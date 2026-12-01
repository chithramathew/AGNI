// swift-tools-version:5.9
import PackageDescription

// AGNI iOS. `AgniCore` is platform-agnostic (Foundation only) so the algorithm
// tests run on any Swift toolchain; `AgniKit` holds the Apple-specific services
// and `AgniUI` the SwiftUI screens. The shippable app target is generated from
// project.yml by XcodeGen (scripts/generate-ios-project.sh).
let package = Package(
    name: "Agni",
    platforms: [.iOS(.v17), .macOS(.v13)],
    products: [
        .library(name: "AgniCore", targets: ["AgniCore"]),
        .library(name: "AgniKit", targets: ["AgniKit"]),
        .library(name: "AgniUI", targets: ["AgniUI"]),
    ],
    dependencies: [
        .package(url: "https://github.com/firebase/firebase-ios-sdk.git", from: "11.6.0"),
    ],
    targets: [
        .target(name: "AgniCore"),
        .target(
            name: "AgniKit",
            dependencies: [
                "AgniCore",
                .product(name: "FirebaseAuth", package: "firebase-ios-sdk"),
                .product(name: "FirebaseFirestore", package: "firebase-ios-sdk"),
                .product(name: "FirebaseFunctions", package: "firebase-ios-sdk"),
                .product(name: "FirebaseAppCheck", package: "firebase-ios-sdk"),
                .product(name: "FirebaseRemoteConfig", package: "firebase-ios-sdk"),
                .product(name: "FirebaseStorage", package: "firebase-ios-sdk"),
            ]
        ),
        .target(
            name: "AgniUI",
            dependencies: ["AgniCore", "AgniKit"],
            resources: [.copy("Resources/curriculum.json")]
        ),
        .testTarget(
            name: "AgniCoreTests",
            dependencies: ["AgniCore"],
            resources: [.copy("Vectors")]
        ),
    ]
)
