// swift-tools-version: 6.0
import PackageDescription

// Note: Apple Foundation Models third-party adapters require Xcode 27 / iOS 27 / macOS 27 SDKs.
// Package manifest uses current SwiftPM minimum tags for cross-toolchain resolution.
let package = Package(
    name: "AgniIOS",
    platforms: [
        .iOS(.v18),
        .macOS(.v15)
    ],
    products: [
        .executable(name: "AgniIOSApp", targets: ["AgniIOS"]),
        .library(name: "AgniIOSKit", targets: ["AgniIOS"])
    ],
    dependencies: [
        .package(url: "https://github.com/firebase/firebase-ios-sdk.git", from: "12.19.0")
    ],
    targets: [
        .executableTarget(
            name: "AgniIOS",
            dependencies: [
                .product(name: "FirebaseCore", package: "firebase-ios-sdk"),
                .product(name: "FirebaseAILogic", package: "firebase-ios-sdk"),
                .product(name: "FirebaseAppCheck", package: "firebase-ios-sdk")
            ]
        )
    ]
)
