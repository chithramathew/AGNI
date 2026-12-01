import Foundation
import Network

/// Reachability, so the UI can say "offline" honestly instead of failing a
/// request first. A missing network never blocks a local feature.
public final class NetworkMonitor: @unchecked Sendable {
    private let monitor = NWPathMonitor()
    private let queue = DispatchQueue(label: "dev.agni.network")
    private var onChange: ((Bool) -> Void)?
    public private(set) var isOnline = true

    public init() {}

    public func start(onChange: @escaping (Bool) -> Void) {
        self.onChange = onChange
        monitor.pathUpdateHandler = { [weak self] path in
            let online = path.status == .satisfied
            self?.isOnline = online
            self?.onChange?(online)
        }
        monitor.start(queue: queue)
    }

    deinit { monitor.cancel() }
}
