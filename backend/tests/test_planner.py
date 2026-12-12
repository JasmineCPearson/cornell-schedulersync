import base64
import unittest

from backend.main import (
    COURSE_CATALOG_BY_ID,
    PartnerProfile,
    PlanningRequest,
    StudentProfile,
    TranscriptImportRequest,
    active_language_code,
    build_plan,
    completed_course_ids,
    detect_preferences,
    effective_fws_completed,
    effective_pe_courses_completed,
    extract_transcript_text,
    hydrate_partner,
    next_language_course_id,
    should_consider_course,
)


class PlannerTests(unittest.TestCase):
    def test_plain_text_transcript_import_returns_extracted_text(self) -> None:
        payload = TranscriptImportRequest(
            filename="transcript.txt",
            mimeType="text/plain",
            contentBase64=base64.b64encode(b"INFO 1300\nINFO 2450\nENGL 1167").decode("ascii"),
        )

        response = extract_transcript_text(payload)

        self.assertEqual(response.filename, "transcript.txt")
        self.assertEqual(response.extractionMethod, "plain-text import")
        self.assertIn("INFO 1300", response.extractedText)

    def test_history_labels_can_infer_writing_language_and_pe_credit(self) -> None:
        profile = StudentProfile(
            college="Arts & Sciences",
            major="Information Science",
            concentration="Data Science",
            classYear="Rising Sophomore",
            term="Fall 2026",
            maxCredits=15,
            languageCode="",
            courseHistory=[
                {
                    "id": "history-1",
                    "courseId": None,
                    "label": "ENGL 1167 FWS: Writing Data, Culture, and Technology",
                    "grade": "",
                },
                {
                    "id": "history-2",
                    "courseId": None,
                    "label": "SPAN 1210 Elementary Spanish I",
                    "grade": "",
                },
                {
                    "id": "history-3",
                    "courseId": None,
                    "label": "PE 1100 Beginning Swimming",
                    "grade": "",
                },
            ],
            completedCourseIds=[],
            completedDistributionCodes=[],
            popularCourseIds=[],
            preferenceTags=[],
            priorCreditIds=[],
            otherApprovedCredits=0,
            fwsCompleted=0,
            peCoursesCompleted=0,
        )

        self.assertEqual(active_language_code(profile), "SPAN")
        self.assertEqual(next_language_course_id(profile), "SPAN1220")
        self.assertEqual(effective_fws_completed(profile), 1)
        self.assertEqual(effective_pe_courses_completed(profile), 1)

    def test_detect_preferences_uses_message_profile_and_credit_cap(self) -> None:
        profile = StudentProfile(
            college="Arts & Sciences",
            major="Information Science",
            concentration="Data Science",
            classYear="Rising Sophomore",
            term="Fall 2026",
            maxCredits=15,
            languageCode="SPAN",
            courseHistory=[
                {
                    "id": "history-1",
                    "courseId": "INFO1300",
                    "label": "INFO 1300",
                    "grade": "A-",
                },
                {
                    "id": "history-2",
                    "courseId": "INFO2450",
                    "label": "INFO 2450",
                    "grade": "B+",
                },
            ],
            completedCourseIds=["INFO1300", "INFO2450", "SPAN1210", "SPAN1220"],
            completedDistributionCodes=["ALC-AS"],
            popularCourseIds=["EAS1540"],
            preferenceTags=["project"],
            fwsCompleted=1,
            peCoursesCompleted=2,
        )

        preferences = detect_preferences(
            profile,
            "I want a data-heavy schedule with Spanish, no Friday classes, and 14 credits or below.",
            [],
            set(),
        )

        self.assertIn("data", preferences.tags)
        self.assertIn("finish_language", preferences.tags)
        self.assertIn("no_friday", preferences.tags)
        self.assertIn("project", preferences.tags)
        self.assertEqual(preferences.credit_cap, 14)

    def test_hydrate_partner_preserves_custom_name_and_forces_information_science_major(self) -> None:
        hydrated = hydrate_partner(
            PartnerProfile(
                id="leo",
                name="Avery",
                major="Operations Research and Engineering",
                courseHistory=[
                    {
                        "id": "partner-history-1",
                        "courseId": "INFO1300",
                        "label": "INFO 1300",
                        "grade": "A-",
                    }
                ],
                completedCourseIds=[],
                completedDistributionCodes=["ALC-AS", "GLC-AS"],
                fwsCompleted=1,
                peCoursesCompleted=2,
                languageCode="SPAN",
                preferenceTags=[],
                lunchWindow="13:00-14:00",
                collaborationGoals=[],
            )
        )

        self.assertIsNotNone(hydrated)
        assert hydrated is not None
        self.assertEqual(hydrated.name, "Avery")
        self.assertEqual(hydrated.major, "Information Science")
        self.assertIn("compact", hydrated.preferenceTags)
        self.assertEqual(len(hydrated.courseHistory), 1)
        self.assertEqual(hydrated.completedCourseIds, ["INFO1300"])
        self.assertEqual(hydrated.completedDistributionCodes, ["ALC-AS", "GLC-AS"])
        self.assertEqual(hydrated.fwsCompleted, 1)
        self.assertEqual(hydrated.peCoursesCompleted, 2)
        self.assertEqual(hydrated.languageCode, "SPAN")

    def test_build_plan_returns_requirement_aware_launch_path(self) -> None:
        payload = PlanningRequest(
            mode="solo",
            message="Build the best sophomore fall for Info Sci data science and keep Spanish on track.",
            history=[],
            profile=StudentProfile(
                college="Arts & Sciences",
                major="Information Science",
                concentration="Data Science",
                classYear="Rising Sophomore",
                term="Fall 2026",
                maxCredits=15,
                languageCode="SPAN",
                courseHistory=[
                    {
                        "id": "history-1",
                        "courseId": "INFO1300",
                        "label": "INFO 1300",
                        "grade": "A-",
                    },
                    {
                        "id": "history-2",
                        "courseId": "INFO2450",
                        "label": "INFO 2450",
                        "grade": "B+",
                    },
                ],
                completedCourseIds=["INFO1300", "INFO2450", "SPAN1210", "SPAN1220"],
                completedDistributionCodes=["ALC-AS", "SSC-AS"],
                popularCourseIds=[],
                preferenceTags=["data", "finish_language"],
                fwsCompleted=1,
                peCoursesCompleted=2,
            ),
            partnerProfile=None,
            filledCourseIds=[],
        )

        response = build_plan(payload)
        launch_option = next(option for option in response.scheduleOptions if option.id == "launch-path")
        launch_ids = {course.id for course in launch_option.courses}

        self.assertLessEqual(launch_option.totalCredits, 15)
        self.assertIn("INFO2950", launch_ids)
        self.assertIn("CS1110", launch_ids)
        self.assertIn("SPAN1230", launch_ids)
        self.assertEqual(response.confidenceLabel, "High confidence")
        self.assertTrue(all(check.passed for check in response.validationChecks))

    def test_base_schedule_drafts_are_not_identical(self) -> None:
        payload = PlanningRequest(
            mode="solo",
            message="Build the best sophomore fall for Info Sci data science and keep Spanish on track.",
            history=[],
            profile=StudentProfile(
                college="Arts & Sciences",
                major="Information Science",
                concentration="Data Science",
                classYear="Rising Sophomore",
                term="Fall 2026",
                maxCredits=15,
                languageCode="SPAN",
                courseHistory=[
                    {
                        "id": "history-1",
                        "courseId": "INFO1300",
                        "label": "INFO 1300",
                        "grade": "A-",
                    },
                    {
                        "id": "history-2",
                        "courseId": "INFO2450",
                        "label": "INFO 2450",
                        "grade": "B+",
                    },
                ],
                completedCourseIds=["INFO1300", "INFO2450", "SPAN1210", "SPAN1220"],
                completedDistributionCodes=["ALC-AS", "SSC-AS"],
                popularCourseIds=[],
                preferenceTags=["data", "finish_language"],
                priorCreditIds=[],
                otherApprovedCredits=0,
                fwsCompleted=1,
                peCoursesCompleted=2,
            ),
            partnerProfile=None,
            filledCourseIds=[],
        )

        response = build_plan(payload)
        base_option_sets = [
            frozenset(course.id for course in option.courses)
            for option in response.scheduleOptions
            if not option.id.startswith("popular-")
        ]

        self.assertEqual(len(base_option_sets), 3)
        self.assertEqual(len(base_option_sets), len(set(base_option_sets)))

    def test_language_recommendations_stay_with_one_inferred_sequence(self) -> None:
        payload = PlanningRequest(
            mode="solo",
            message="Keep my language requirement moving, but do not bounce me between languages.",
            history=[],
            profile=StudentProfile(
                college="Arts & Sciences",
                major="Information Science",
                concentration="Data Science",
                classYear="Rising Sophomore",
                term="Fall 2026",
                maxCredits=15,
                languageCode="",
                courseHistory=[
                    {
                        "id": "history-1",
                        "courseId": "INFO1300",
                        "label": "INFO 1300",
                        "grade": "A-",
                    },
                    {
                        "id": "history-2",
                        "courseId": "INFO2450",
                        "label": "INFO 2450",
                        "grade": "B+",
                    },
                    {
                        "id": "history-3",
                        "courseId": "SPAN1210",
                        "label": "SPAN 1210",
                        "grade": "A-",
                    },
                    {
                        "id": "history-4",
                        "courseId": "SPAN1220",
                        "label": "SPAN 1220",
                        "grade": "B+",
                    },
                ],
                completedCourseIds=["INFO1300", "INFO2450", "SPAN1210", "SPAN1220"],
                completedDistributionCodes=[],
                popularCourseIds=[],
                preferenceTags=["finish_language"],
                fwsCompleted=1,
                peCoursesCompleted=0,
            ),
            partnerProfile=None,
            filledCourseIds=[],
        )

        response = build_plan(payload)
        scheduled_language_ids = [
            course.id
            for option in response.scheduleOptions
            for course in option.courses
            if course.id.startswith(("SPAN", "FREN", "GERM", "ITAL", "JAPAN", "KOREA", "ARAB", "CHIN", "PORT"))
        ]
        recommended_language_ids = [
            course.id
            for course in response.recommendations
            if course.id.startswith(("SPAN", "FREN", "GERM", "ITAL", "JAPAN", "KOREA", "ARAB", "CHIN", "PORT"))
        ]

        self.assertIn("SPAN1230", scheduled_language_ids)
        self.assertTrue(all(course_id.startswith("SPAN") for course_id in scheduled_language_ids))
        self.assertTrue(all(course_id.startswith("SPAN") for course_id in recommended_language_ids))

    def test_completed_linear_algebra_overlap_blocks_duplicate_credit_recommendation(self) -> None:
        base_history = [
            {
                "id": "history-1",
                "courseId": "INFO1200",
                "label": "INFO 1200",
                "grade": "A-",
            },
            {
                "id": "history-2",
                "courseId": "INFO1300",
                "label": "INFO 1300",
                "grade": "A",
            },
            {
                "id": "history-3",
                "courseId": "INFO2450",
                "label": "INFO 2450",
                "grade": "A-",
            },
            {
                "id": "history-4",
                "courseId": "INFO2850",
                "label": "INFO 2850",
                "grade": "B+",
            },
            {
                "id": "history-5",
                "courseId": "INFO2950",
                "label": "INFO 2950",
                "grade": "A-",
            },
            {
                "id": "history-6",
                "courseId": "CS1110",
                "label": "CS 1110",
                "grade": "A",
            },
            {
                "id": "history-7",
                "courseId": "STSCI2100",
                "label": "STSCI 2100",
                "grade": "A-",
            },
            {
                "id": "history-8",
                "courseId": "MATH1110",
                "label": "MATH 1110",
                "grade": "B+",
            },
            {
                "id": "history-9",
                "courseId": "SPAN2090",
                "label": "SPAN 2090",
                "grade": "A-",
            },
        ]
        base_completed_ids = [
            "INFO1200",
            "INFO1300",
            "INFO2450",
            "INFO2850",
            "INFO2950",
            "CS1110",
            "STSCI2100",
            "MATH1110",
            "SPAN1210",
            "SPAN1220",
            "SPAN1230",
            "SPAN2090",
        ]

        base_profile = StudentProfile(
            college="Arts & Sciences",
            major="Information Science",
            concentration="Data Science",
            classYear="Rising Junior",
            term="Fall 2026",
            maxCredits=15,
            languageCode="SPAN",
            courseHistory=base_history,
            completedCourseIds=base_completed_ids,
            completedDistributionCodes=["ALC-AS", "ETM-AS", "SSC-AS", "SDS-AS", "SMR-AS"],
            popularCourseIds=[],
            preferenceTags=["data"],
            fwsCompleted=1,
            peCoursesCompleted=2,
        )

        self.assertTrue(
            should_consider_course(
                COURSE_CATALOG_BY_ID["MATH2310"],
                base_profile,
                completed_course_ids(base_profile),
            )
        )

        overlap_profile = StudentProfile(
            college="Arts & Sciences",
            major="Information Science",
            concentration="Data Science",
            classYear="Rising Junior",
            term="Fall 2026",
            maxCredits=15,
            languageCode="SPAN",
            courseHistory=[
                *base_history,
                {
                    "id": "history-10",
                    "courseId": None,
                    "label": "MATH 2940 Linear Algebra for Engineers",
                    "grade": "A-",
                },
            ],
            completedCourseIds=base_completed_ids,
            completedDistributionCodes=["ALC-AS", "ETM-AS", "SSC-AS", "SDS-AS", "SMR-AS"],
            popularCourseIds=[],
            preferenceTags=["data"],
            fwsCompleted=1,
            peCoursesCompleted=2,
        )
        payload = PlanningRequest(
            mode="solo",
            message="Keep the data science path moving without repeating old linear algebra credit.",
            history=[],
            profile=overlap_profile,
            partnerProfile=None,
            filledCourseIds=[],
        )

        self.assertFalse(
            should_consider_course(
                COURSE_CATALOG_BY_ID["MATH2310"],
                overlap_profile,
                completed_course_ids(overlap_profile),
            )
        )

        response = build_plan(payload)
        recommended_ids = {course.id for course in response.recommendations}
        scheduled_ids = {
            course.id
            for option in response.scheduleOptions
            for course in option.courses
        }

        self.assertNotIn("MATH2310", recommended_ids)
        self.assertNotIn("MATH2310", scheduled_ids)

    def test_engineering_view_uses_engineering_requirement_framing(self) -> None:
        payload = PlanningRequest(
            mode="solo",
            message="Build the strongest Info Sci semester while keeping engineering breadth in mind.",
            history=[],
            profile=StudentProfile(
                college="Engineering",
                major="Information Science",
                concentration="Data Science",
                classYear="Rising Sophomore",
                term="Fall 2026",
                maxCredits=15,
                languageCode="SPAN",
                courseHistory=[
                    {
                        "id": "history-1",
                        "courseId": "INFO1300",
                        "label": "INFO 1300",
                        "grade": "A-",
                    },
                    {
                        "id": "history-2",
                        "courseId": "INFO2450",
                        "label": "INFO 2450",
                        "grade": "B+",
                    },
                ],
                completedCourseIds=["INFO1300", "INFO2450", "SPAN1210", "SPAN1220"],
                completedDistributionCodes=["ETM"],
                popularCourseIds=[],
                preferenceTags=["data"],
                fwsCompleted=1,
                peCoursesCompleted=1,
            ),
            partnerProfile=None,
            filledCourseIds=[],
        )

        response = build_plan(payload)

        self.assertNotIn("language", {signal.id for signal in response.requirementSignals})
        self.assertIn(
            "engineering liberal studies tags",
            " ".join(response.summaryBullets).lower(),
        )

    def test_filled_core_course_triggers_advisor_fallback(self) -> None:
        payload = PlanningRequest(
            mode="solo",
            message="Replan my sophomore fall after a core course filled up.",
            history=[],
            profile=StudentProfile(
                college="Arts & Sciences",
                major="Information Science",
                concentration="Data Science",
                classYear="Rising Sophomore",
                term="Fall 2026",
                maxCredits=15,
                languageCode="SPAN",
                courseHistory=[
                    {
                        "id": "history-1",
                        "courseId": "INFO1300",
                        "label": "INFO 1300",
                        "grade": "A-",
                    },
                    {
                        "id": "history-2",
                        "courseId": "INFO2450",
                        "label": "INFO 2450",
                        "grade": "B+",
                    },
                ],
                completedCourseIds=["INFO1300", "INFO2450", "SPAN1210", "SPAN1220"],
                completedDistributionCodes=["ALC-AS", "SSC-AS"],
                popularCourseIds=[],
                preferenceTags=["data", "finish_language"],
                fwsCompleted=1,
                peCoursesCompleted=2,
            ),
            partnerProfile=None,
            filledCourseIds=["CS1110"],
        )

        response = build_plan(payload)

        self.assertIsNotNone(response.advisorFallback)
        self.assertEqual(response.confidenceLabel, "Low confidence")

    def test_selected_popular_class_surfaces_in_recommendations(self) -> None:
        payload = PlanningRequest(
            mode="solo",
            message="I want one classic Cornell elective in the mix if it fits.",
            history=[],
            profile=StudentProfile(
                college="Arts & Sciences",
                major="Information Science",
                concentration="Data Science",
                classYear="Rising Sophomore",
                term="Fall 2026",
                maxCredits=15,
                languageCode="",
                courseHistory=[
                    {
                        "id": "history-1",
                        "courseId": "INFO1300",
                        "label": "INFO 1300",
                        "grade": "A",
                    },
                    {
                        "id": "history-2",
                        "courseId": "INFO2450",
                        "label": "INFO 2450",
                        "grade": "A-",
                    },
                ],
                completedCourseIds=["INFO1300", "INFO2450"],
                completedDistributionCodes=[],
                popularCourseIds=["EAS1540"],
                preferenceTags=[],
                fwsCompleted=0,
                peCoursesCompleted=0,
            ),
            partnerProfile=None,
            filledCourseIds=[],
        )

        response = build_plan(payload)
        recommendation_ids = {course.id for course in response.recommendations}

        self.assertIn("EAS1540", recommendation_ids)

    def test_plan_adds_automatic_popular_fit_schedule_option(self) -> None:
        payload = PlanningRequest(
            mode="solo",
            message="Build a strong sophomore fall and include one fun Cornell favorite if it fits cleanly.",
            history=[],
            profile=StudentProfile(
                college="Arts & Sciences",
                major="Information Science",
                concentration="Data Science",
                classYear="Rising Sophomore",
                term="Fall 2026",
                maxCredits=15,
                languageCode="SPAN",
                courseHistory=[
                    {
                        "id": "history-1",
                        "courseId": "INFO1300",
                        "label": "INFO 1300",
                        "grade": "A",
                    },
                    {
                        "id": "history-2",
                        "courseId": "INFO2450",
                        "label": "INFO 2450",
                        "grade": "A-",
                    },
                ],
                completedCourseIds=["INFO1300", "INFO2450", "SPAN1210", "SPAN1220"],
                completedDistributionCodes=[],
                popularCourseIds=[],
                preferenceTags=["data"],
                fwsCompleted=1,
                peCoursesCompleted=0,
            ),
            partnerProfile=None,
            filledCourseIds=[],
        )

        response = build_plan(payload)
        popular_option = next(
            (option for option in response.scheduleOptions if option.id.startswith("popular-")),
            None,
        )

        self.assertIsNotNone(popular_option)
        self.assertTrue(
            {"PSYCH1101", "ANTHR2310", "HADM4300", "ASTRO1101"}
            & {course.id for course in popular_option.courses}
        )
        self.assertNotIn("EAS1540", {course.id for course in popular_option.courses})
        self.assertTrue(
            any("automatic popular-class fit" in bullet.lower() for bullet in response.summaryBullets)
        )

    def test_course_history_informs_recommended_credit_load(self) -> None:
        payload = PlanningRequest(
            mode="solo",
            message="Build me the strongest fall that still feels realistic.",
            history=[],
            profile=StudentProfile(
                college="Arts & Sciences",
                major="Information Science",
                concentration="Data Science",
                classYear="Rising Sophomore",
                term="Fall 2026",
                maxCredits=17,
                languageCode="SPAN",
                courseHistory=[
                    {
                        "id": "history-1",
                        "courseId": "INFO1300",
                        "label": "INFO 1300",
                        "grade": "A",
                    },
                    {
                        "id": "history-2",
                        "courseId": "INFO2450",
                        "label": "INFO 2450",
                        "grade": "A-",
                    },
                    {
                        "id": "history-3",
                        "courseId": "CS1110",
                        "label": "CS 1110 / 1112",
                        "grade": "B+",
                    },
                ],
                completedCourseIds=["INFO1300", "INFO2450", "CS1110"],
                completedDistributionCodes=[],
                popularCourseIds=[],
                preferenceTags=[],
                fwsCompleted=1,
                peCoursesCompleted=2,
            ),
            partnerProfile=None,
            filledCourseIds=[],
        )

        response = build_plan(payload)

        self.assertGreaterEqual(response.recommendedCreditLoad, 14)
        self.assertIn("previous classes", response.creditLoadRationale.lower())

    def test_approved_prior_credit_offsets_writing_and_surfaces_in_summary(self) -> None:
        payload = PlanningRequest(
            mode="solo",
            message="Build me a realistic sophomore fall that uses my approved prior credit correctly.",
            history=[],
            profile=StudentProfile(
                college="Arts & Sciences",
                major="Information Science",
                concentration="Data Science",
                classYear="Rising Sophomore",
                term="Fall 2026",
                maxCredits=15,
                languageCode="",
                courseHistory=[
                    {
                        "id": "history-1",
                        "courseId": "INFO1300",
                        "label": "INFO 1300",
                        "grade": "A",
                    },
                    {
                        "id": "history-2",
                        "courseId": "INFO2450",
                        "label": "INFO 2450",
                        "grade": "A-",
                    },
                ],
                completedCourseIds=["INFO1300", "INFO2450"],
                completedDistributionCodes=[],
                popularCourseIds=[],
                preferenceTags=[],
                priorCreditIds=["AP_ENGLISH_5"],
                otherApprovedCredits=4,
                fwsCompleted=1,
                peCoursesCompleted=0,
            ),
            partnerProfile=None,
            filledCourseIds=[],
        )

        response = build_plan(payload)
        fws_signal = next(signal for signal in response.requirementSignals if signal.id == "fws")

        self.assertEqual(fws_signal.status, "done")
        self.assertIn("approved", fws_signal.detail.lower())
        self.assertTrue(
            any("approved prior credit" in bullet.lower() for bullet in response.summaryBullets)
        )

    def test_completed_data_foundations_can_surface_unlocked_next_courses(self) -> None:
        payload = PlanningRequest(
            mode="solo",
            message="Show me the strongest next options now that I already have the main foundations done.",
            history=[],
            profile=StudentProfile(
                college="Arts & Sciences",
                major="Information Science",
                concentration="Data Science",
                classYear="Rising Sophomore",
                term="Fall 2026",
                maxCredits=16,
                languageCode="",
                courseHistory=[
                    {
                        "id": "history-1",
                        "courseId": "INFO1300",
                        "label": "INFO 1300",
                        "grade": "A",
                    },
                    {
                        "id": "history-2",
                        "courseId": "INFO2450",
                        "label": "INFO 2450",
                        "grade": "A-",
                    },
                    {
                        "id": "history-3",
                        "courseId": "INFO2950",
                        "label": "INFO 2950",
                        "grade": "A-",
                    },
                    {
                        "id": "history-4",
                        "courseId": "STSCI2100",
                        "label": "STSCI 2100",
                        "grade": "B+",
                    },
                    {
                        "id": "history-5",
                        "courseId": "CS1110",
                        "label": "CS 1110",
                        "grade": "A-",
                    },
                ],
                completedCourseIds=["INFO1300", "INFO2450", "INFO2950", "STSCI2100", "CS1110"],
                completedDistributionCodes=[],
                popularCourseIds=[],
                preferenceTags=["data"],
                priorCreditIds=[],
                otherApprovedCredits=0,
                fwsCompleted=1,
                peCoursesCompleted=0,
            ),
            partnerProfile=None,
            filledCourseIds=[],
        )

        response = build_plan(payload)
        recommendation_ids = {course.id for course in response.recommendations}

        self.assertTrue({"INFO3312", "INFO3350", "INFO3900"} & recommendation_ids)


if __name__ == "__main__":
    unittest.main()
