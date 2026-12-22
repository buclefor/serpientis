import XCTest

/// Opens the real app, starts level 1 and throws a ball.
final class GameplayTests: XCTestCase {
    @MainActor
    func testStartsLevelAndThrowsBall() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launch()

        let playButton = app.webViews.buttons["Jugar"]
        XCTAssertTrue(playButton.waitForExistence(timeout: 90), "The start screen did not appear")
        capture(app, name: "menu")

        playButton.tap()
        XCTAssertTrue(app.webViews.staticTexts["1. La pirámide"].waitForExistence(timeout: 20), "Level 1 did not start")
        sleep(2)
        capture(app, name: "level")

        let hand = app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.8))
        let cans = app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.57))
        hand.press(forDuration: 0.05, thenDragTo: cans, withVelocity: .fast, thenHoldForDuration: 0)
        sleep(4)
        capture(app, name: "throw")

        let fourBallsLeft = app.webViews.descendants(matching: .any)["Quedan 4 bolas"]
        XCTAssertTrue(fourBallsLeft.waitForExistence(timeout: 10), "The ball was not thrown")
    }

    @MainActor
    private func capture(_ app: XCUIApplication, name: String) {
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }
}
