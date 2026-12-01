import XCTest

/// First-run flow: the consent gate appears before anything else and the learner
/// can reach the app without granting a single optional purpose.
final class AgniUITests: XCTestCase {
    func testConsentGateOnFirstRun() {
        let app = XCUIApplication()
        app.launchArguments += ["-ui-testing"]
        app.launch()
        XCTAssertTrue(app.staticTexts["Your data, your call"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.staticTexts["On-device learning (required)"].exists)
    }

    func testCanContinueWithoutOptionalConsent() {
        let app = XCUIApplication()
        app.launchArguments += ["-ui-testing"]
        app.launch()
        let continueButton = app.buttons["Continue with these choices"]
        XCTAssertTrue(continueButton.waitForExistence(timeout: 10))
        continueButton.tap()
        XCTAssertTrue(app.buttons["Skip — stay fully offline"].waitForExistence(timeout: 5))
    }
}
