import Foundation
import AuthenticationServices
import CryptoKit
import FirebaseAuth

/// Identity. Email + password and Sign in with Apple; anonymous when the learner
/// does not want an account. Nothing here is required to use the app.
public final class AuthService: NSObject, ObservableObject, @unchecked Sendable {
    @Published public private(set) var isSignedIn = false
    @Published public private(set) var uid: String?
    @Published public private(set) var displayName: String?

    private var handle: AuthStateDidChangeListenerHandle?
    private var webAuthPresentationAnchor: ASPresentationAnchor?

    public override init() {
        super.init()
    }

    public func observe() {
        guard FirebaseBootstrap.shared.isConfigured else { return }
        handle = Auth.auth().addStateDidChangeListener { [weak self] _, user in
            self?.isSignedIn = user != nil
            self?.uid = user?.uid
            self?.displayName = user?.displayName
        }
    }

    deinit {
        if let handle { Auth.auth().removeStateDidChangeListener(handle) }
    }

    public func signIn(email: String, password: String) async throws {
        try await Auth.auth().signIn(withEmail: email, password: password)
    }

    public func signUp(email: String, password: String, displayName: String) async throws {
        let result = try await Auth.auth().createUser(withEmail: email, password: password)
        if let user = result.user {
            let change = user.createProfileChangeRequest()
            change.displayName = displayName
            try await change.commitChanges()
        }
    }

    public func signInAnonymously() async throws {
        try await Auth.auth().signInAnonymously()
    }

    public func sendPasswordReset(email: String) async throws {
        try await Auth.auth().sendPasswordResetEmail(toEmail: email)
    }

    public func signOut() {
        try? Auth.auth().signOut()
    }

    // ── Sign in with Apple ──────────────────────────────────────────────────
    public func signInWithApple() async throws {
        let nonce = Self.randomNonce()
        let request = ASAuthorizationAppleIDProvider().createRequest()
        request.requestedScopes = [.fullName, .email]
        request.nonce = Self.sha256(nonce)

        let authorization = try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<ASAuthorization, Error>) in
            let controller = ASAuthorizationController(authorizationRequests: [request])
            let delegate = AppleSignInDelegate(continuation: continuation)
            controller.delegate = delegate
            controller.presentationContextProvider = self
            controller.performRequests()
            self.appleDelegate = delegate
        }

        guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
              let tokenData = credential.identityToken,
              let token = String(data: tokenData, encoding: .utf8) else {
            throw AgniAuthError.appleCredentialMissing
        }

        let firebaseCredential = OAuthProvider.appleCredential(
            withIDToken: token, rawNonce: nonce, fullName: credential.fullName
        )
        try await Auth.auth().signIn(with: firebaseCredential)
    }

    private var appleDelegate: AppleSignInDelegate?

    private static func randomNonce(length: Int = 32) -> String {
        let charset = Array("0123456789ABCDEFGHIJKLMNOPQRSTUVXYZabcdefghijklmnopqrstuvwxyz-._")
        var result = ""
        var remaining = length
        while remaining > 0 {
            var random: UInt8 = 0
            let status = SecRandomCopyBytes(kSecRandomDefault, 1, &random)
            guard status == errSecSuccess else { continue }
            if random < charset.count {
                result.append(charset[Int(random) % charset.count])
                remaining -= 1
            }
        }
        return result
    }

    private static func sha256(_ input: String) -> String {
        let hashed = SHA256.hash(data: Data(input.utf8))
        return hashed.map { String(format: "%02x", $0) }.joined()
    }
}

extension AuthService: ASAuthorizationControllerPresentationContextProviding {
    public func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        if let anchor = webAuthPresentationAnchor { return anchor }
        let scene = UIApplication.shared.connectedScenes.first as? UIWindowScene
        return scene?.windows.first ?? ASPresentationAnchor()
    }
}

private final class AppleSignInDelegate: NSObject, ASAuthorizationControllerDelegate {
    private let continuation: CheckedContinuation<ASAuthorization, Error>

    init(continuation: CheckedContinuation<ASAuthorization, Error>) {
        self.continuation = continuation
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        continuation.resume(returning: authorization)
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        continuation.resume(throwing: error)
    }
}

public enum AgniAuthError: LocalizedError {
    case appleCredentialMissing

    public var errorDescription: String? {
        switch self {
        case .appleCredentialMissing: return "Apple did not return a usable credential."
        }
    }
}

#if canImport(UIKit)
import UIKit
#endif
