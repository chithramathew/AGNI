import XCTest
@testable import AgniCore

/// Replays the shared golden vectors (contracts/vectors) against the Swift core.
/// The same files drive the Kotlin and JavaScript suites.
final class VectorTests: XCTestCase {

    private func load(_ name: String) throws -> [String: Any] {
        let bundle = Bundle.module
        guard let url = bundle.url(forResource: name, withExtension: "json", subdirectory: "Vectors")
            ?? bundle.url(forResource: name, withExtension: "json") else {
            XCTFail("missing vector file \(name).json")
            return [:]
        }
        let data = try Data(contentsOf: url)
        return try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])
    }

    private func srs(_ dict: [String: Any]) -> SrsState {
        SrsState(
            stability: dict["stability"] as? Double ?? 0,
            difficulty: dict["difficulty"] as? Double ?? 0,
            reps: dict["reps"] as? Int ?? 0,
            lapses: dict["lapses"] as? Int ?? 0,
            stateCode: dict["state"] as? Int ?? 0,
            scheduledDays: dict["scheduledDays"] as? Int ?? 0,
            lastReview: (dict["lastReview"] as? NSNumber)?.int64Value
        )
    }

    private func assertCard(_ expected: [String: Any], _ actual: SrsState, _ label: String,
                            file: StaticString = #filePath, line: UInt = #line) {
        XCTAssertEqual(actual.stability, expected["stability"] as? Double ?? -1, accuracy: 1e-9, "\(label) stability", file: file, line: line)
        XCTAssertEqual(actual.difficulty, expected["difficulty"] as? Double ?? -1, accuracy: 1e-9, "\(label) difficulty", file: file, line: line)
        XCTAssertEqual(actual.reps, expected["reps"] as? Int, "\(label) reps", file: file, line: line)
        XCTAssertEqual(actual.lapses, expected["lapses"] as? Int, "\(label) lapses", file: file, line: line)
        XCTAssertEqual(actual.stateCode, expected["state"] as? Int, "\(label) state", file: file, line: line)
        XCTAssertEqual(actual.scheduledDays, expected["scheduledDays"] as? Int, "\(label) scheduledDays", file: file, line: line)
        XCTAssertEqual(actual.lastReview, (expected["lastReview"] as? NSNumber)?.int64Value, "\(label) lastReview", file: file, line: line)
    }

    func testSrsReplaysEveryReviewVector() throws {
        let v = try load("fsrs")
        for caseDict in try XCTUnwrap(v["cases"] as? [[String: Any]]) {
            let name = caseDict["name"] as? String ?? "?"
            let card = srs(try XCTUnwrap(caseDict["card"] as? [String: Any]))
            let grade = try XCTUnwrap(Grade(rawValue: caseDict["grade"] as? Int ?? 0))
            let now = (caseDict["now"] as? NSNumber)?.int64Value ?? 0
            let actual = Srs.review(card, grade: grade, nowMs: now)
            assertCard(try XCTUnwrap(caseDict["expected"] as? [String: Any]), actual, name)
        }
    }

    func testSrsFourGoodReviewsInSequence() throws {
        let v = try load("fsrs")
        var card = SrsState()
        for (i, step) in try XCTUnwrap(v["sequence_good_x4"] as? [[String: Any]]).enumerated() {
            card = Srs.review(card, grade: .good, nowMs: 1_760_000_000_000 + Int64(i) * 3 * Srs.dayMs)
            let expected = try XCTUnwrap((step["card"] as? [String: Any]))
            assertCard(expected, card, "seq\(i)")
        }
    }

    func testGradingReplaysEveryMarkingVector() throws {
        let v = try load("grading")
        let questions = try XCTUnwrap(v["questions"] as? [[String: Any]]).map { q in
            QuizQuestion(id: q["id"] as? String ?? "", prompt: "", options: [],
                         correctIndex: q["correctIndex"] as? Int ?? 0, explanation: "",
                         marks: q["marks"] as? Int ?? 3, negativeMarks: q["negativeMarks"] as? Int ?? 1)
        }
        for caseDict in try XCTUnwrap(v["cases"] as? [[String: Any]]) {
            let name = caseDict["name"] as? String ?? "?"
            let selected = try XCTUnwrap(caseDict["selected"] as? [Any]).map { $0 as? Int }
            let actual = Grading.grade(questions: questions, selected: selected)
            let e = try XCTUnwrap(caseDict["expected"] as? [String: Any])
            XCTAssertEqual(actual.score, e["score"] as? Int, "\(name) score")
            XCTAssertEqual(actual.totalMarks, e["totalMarks"] as? Int, "\(name) total")
            XCTAssertEqual(actual.correctCount, e["correctCount"] as? Int, "\(name) correct")
            XCTAssertEqual(actual.wrongCount, e["wrongCount"] as? Int, "\(name) wrong")
            XCTAssertEqual(actual.skippedCount, e["skippedCount"] as? Int, "\(name) skipped")
            XCTAssertEqual(actual.passed, e["passed"] as? Bool, "\(name) passed")
        }
    }

    func testXpLevelsAwardsAndStreaks() throws {
        let v = try load("xp")
        for caseDict in try XCTUnwrap(v["level_cases"] as? [[String: Any]]) {
            XCTAssertEqual(Xp.level(for: caseDict["xp"] as? Int ?? 0), caseDict["level"] as? Int)
        }
        for caseDict in try XCTUnwrap(v["streak_cases"] as? [[String: Any]]) {
            let actual = Xp.updateStreak(lastActive: caseDict["last"] as? String,
                                         today: caseDict["today"] as? String ?? "",
                                         streak: caseDict["streak"] as? Int ?? 0)
            let e = try XCTUnwrap(caseDict["expected"] as? [String: Any])
            XCTAssertEqual(actual.streak, e["streak"] as? Int, "\(caseDict["name"] ?? "") streak")
            XCTAssertEqual(actual.changed, e["changed"] as? Bool, "\(caseDict["name"] ?? "") changed")
            XCTAssertEqual(actual.reset, e["reset"] as? Bool, "\(caseDict["name"] ?? "") reset")
        }
        for caseDict in try XCTUnwrap(v["award_cases"] as? [[String: Any]]) {
            let earned = caseDict["earnedToday"] as? Int ?? 0
            let award: XpAward
            switch caseDict["event"] as? String {
            case "lesson_completed": award = Xp.awardLesson(earnedToday: earned, repeat: caseDict["repeat"] as? Bool ?? false)
            case "quiz_completed": award = Xp.awardQuiz(earnedToday: earned, perfect: caseDict["perfect"] as? Bool ?? false)
            case "flashcards_reviewed": award = Xp.awardFlashcards(earnedToday: earned, cardsReviewed: 5)
            case "note_created": award = Xp.awardNote(earnedToday: earned)
            case "tutor_question": award = Xp.awardTutor(earnedToday: earned)
            case "doubt_accepted": award = Xp.awardDoubtAccepted(earnedToday: earned)
            case "streak_day": award = Xp.awardStreakDay(earnedToday: earned, streak: caseDict["streak"] as? Int ?? 0)
            default: XCTFail("unknown xp event"); return
            }
            let e = try XCTUnwrap(caseDict["expected"] as? [String: Any])
            XCTAssertEqual(award.awarded, e["awarded"] as? Int, "\(caseDict["name"] ?? "") awarded")
            XCTAssertEqual(award.capped, e["capped"] as? Bool, "\(caseDict["name"] ?? "") capped")
        }
    }

    func testOutboxBackoffAndDeadLettering() throws {
        let v = try load("outbox")
        for caseDict in try XCTUnwrap(v["cases"] as? [[String: Any]]) {
            let tries = caseDict["tries"] as? Int ?? 0
            XCTAssertEqual(OutboxPolicy.backoffSeconds(tries: tries), caseDict["delaySeconds"] as? Int, "tries=\(tries) delay")
            XCTAssertEqual(OutboxPolicy.nextAttemptAt(tries: tries, nowMs: 1_760_000_000_000),
                           (caseDict["nextAttemptAt"] as? NSNumber)?.int64Value)
            XCTAssertEqual(OutboxPolicy.isDead(tries: tries), caseDict["dead"] as? Bool, "tries=\(tries) dead")
        }
    }

    func testConflictResolutionIsDeterministic() throws {
        let v = try load("conflict")
        for caseDict in try XCTUnwrap(v["cases"] as? [[String: Any]]) {
            let local = try XCTUnwrap(caseDict["local"] as? [String: Any])
            let remote = try XCTUnwrap(caseDict["remote"] as? [String: Any])
            let tomb = (caseDict["tombstone"] as? [String: Any]).map { Tombstone(deletedAt: $0["deletedAt"] as? String ?? "") }
            let actual = Conflict.resolve(
                local: DocEnvelope(updatedAt: local["updatedAt"] as? String ?? "",
                                   deviceId: local["deviceId"] as? String ?? ""),
                remote: DocEnvelope(updatedAt: remote["updatedAt"] as? String ?? "",
                                    deviceId: remote["deviceId"] as? String ?? ""),
                tombstone: tomb)
            XCTAssertEqual(actual.rawValue, caseDict["expected"] as? String, caseDict["name"] as? String ?? "")
        }
    }

    func testRedactionCoversEveryRuleAndIsIdempotent() throws {
        let v = try load("redaction")
        for caseDict in try XCTUnwrap(v["cases"] as? [[String: Any]]) {
            let actual = Redact.redact(caseDict["input"] as? String ?? "",
                                       keepUrls: caseDict["keepUrls"] as? Bool ?? false)
            XCTAssertEqual(actual, caseDict["expected"] as? String, caseDict["name"] as? String ?? "")
        }
    }

    func testRoutingReplaysEveryHybridDecision() throws {
        let v = try load("routing")
        for caseDict in try XCTUnwrap(v["cases"] as? [[String: Any]]) {
            let i = try XCTUnwrap(caseDict["input"] as? [String: Any])
            let input = RoutingInput(
                mode: AiMode(rawValue: i["mode"] as? String ?? "") ?? .preferCloud,
                cloudConsent: i["cloudConsent"] as? Bool ?? false,
                coreConsent: i["coreConsent"] as? Bool ?? true,
                onDeviceReady: i["onDeviceReady"] as? Bool ?? false,
                online: i["online"] as? Bool ?? false,
                promptChars: i["promptChars"] as? Int ?? 0,
                localMaxChars: i["localMaxChars"] as? Int ?? 2000,
                cloudBudgetRemaining: i["cloudBudgetRemaining"] as? Int ?? 0,
                forceOffline: i["forceOffline"] as? Bool ?? false)
            let (route, reason) = Routing.decide(input)
            let e = try XCTUnwrap(caseDict["expected"] as? [String: Any])
            XCTAssertEqual(route.rawValue, e["route"] as? String, "\(caseDict["name"] ?? "") route")
            XCTAssertEqual(reason.rawValue, e["reason"] as? String, "\(caseDict["name"] ?? "") reason")
        }
    }

    func testConsentGatesEachFeatureByPurpose() throws {
        let v = try load("consent")
        for caseDict in try XCTUnwrap(v["cases"] as? [[String: Any]]) {
            let raw = try XCTUnwrap(caseDict["purposes"] as? [String: Bool])
            var purposes: [ConsentPurpose: Bool] = [:]
            for (key, value) in raw { purposes[ConsentPurpose(rawValue: key) ?? .coreLocal] = value }
            let state = ConsentState(purposes: purposes)
            let expected = try XCTUnwrap(caseDict["expected"] as? [String: Bool])
            for (featureKey, allowed) in expected {
                guard let feature = Feature(rawValue: featureKey) else { continue }
                XCTAssertEqual(Consent.canUse(feature, state), allowed, "\(caseDict["name"] ?? "").\(featureKey)")
            }
        }
    }
}
