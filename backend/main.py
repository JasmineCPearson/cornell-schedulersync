from __future__ import annotations

import base64
import binascii
import re
import subprocess
import tempfile
from dataclasses import dataclass
from itertools import combinations
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

Day = Literal["Mon", "Tue", "Wed", "Thu", "Fri"]
ChatRole = Literal["assistant", "user"]
PlanningMode = Literal["solo", "collaborative"]
Availability = Literal["open", "nearly_full", "full"]
RequirementStatus = Literal["done", "next", "later"]

TERM_OPTIONS = ("Fall 2026", "Spring 2027")
SAMPLE_DATA_NOTE = (
    "This MVP uses Cornell-aligned sample data for demo purposes only. It is not a live "
    "registrar, degree-audit, or seat-availability feed."
)
DISTRIBUTION_CATEGORIES = (
    "ALC-AS",
    "BIO-AS",
    "ETM-AS",
    "GLC-AS",
    "HST-AS",
    "PHS-AS",
    "SCD-AS",
    "SSC-AS",
    "SDS-AS",
    "SMR-AS",
)
ENGINEERING_DISTRIBUTION_CATEGORIES = (
    "ALC",
    "CA",
    "CE",
    "ETM",
    "FL",
    "GLC",
    "HA",
    "HST",
    "KCM",
    "LA/LAD",
    "SBA",
    "SCD",
    "SSC",
)
CALS_DISTRIBUTION_CATEGORIES = (
    "AFS-AG",
    "BSC-AG",
    "CA-AG",
    "D-AG",
    "DLG-AG",
    "DLS-AG",
    "EEE-AG",
    "ETH-AG",
    "FL-AG",
    "HA-AG",
    "LA-AG",
    "ORL-AG",
    "PSC-AG",
    "SBA-AG",
    "SCH-AG",
    "WRT-AG",
)
ALL_DISTRIBUTION_CATEGORIES = (
    *DISTRIBUTION_CATEGORIES,
    *ENGINEERING_DISTRIBUTION_CATEGORIES,
    *CALS_DISTRIBUTION_CATEGORIES,
)
PRIOR_CREDIT_POLICY_LIBRARY = {
    "AP_ENGLISH_5": {
        "label": "AP English score of 5",
        "credit_value": 3,
        "fws_offset": 1,
        "pe_offset": 0,
    },
    "TRANSFER_FWS_APPROVED": {
        "label": "Approved transfer FWS",
        "credit_value": 0,
        "fws_offset": 1,
        "pe_offset": 0,
    },
    "VARSITY_PE": {
        "label": "Varsity athletics PE credit",
        "credit_value": 0,
        "fws_offset": 0,
        "pe_offset": 1,
    },
    "MARCHING_BAND_PE": {
        "label": "Marching band PE credit",
        "credit_value": 0,
        "fws_offset": 0,
        "pe_offset": 1,
    },
    "TRANSFER_PE": {
        "label": "Approved transfer PE credit",
        "credit_value": 0,
        "fws_offset": 0,
        "pe_offset": 1,
    },
}

INFO_FOUNDATION_EQUIVALENTS = {"INFO1200", "INFO1260"}
NETWORKS_EQUIVALENTS = {"INFO2850", "INFO2040"}
PROGRAMMING_EQUIVALENTS = {"CS1110", "CS1112"}
STATS_EQUIVALENTS = {"STSCI2100"}
CALCULUS_EQUIVALENTS = {"MATH1110", "MATH1120"}
NON_CORE_CREDIT_OVERLAP_GROUPS = (
    frozenset({"MATH2210", "MATH2230", "MATH2310", "MATH2940"}),
)
HISTORY_COURSE_ID_ALIASES = {
    "INFO2040": "INFO2850",
    "INFO2951": "INFO2950",
    "CS1112": "CS1110",
    "MATH2210": "MATH2210",
    "MATH2230": "MATH2230",
    "MATH2310": "MATH2310",
    "MATH2940": "MATH2940",
}

LANGUAGE_SEQUENCE_DEFINITIONS = {
    "SPAN": {
        "name": "Spanish",
        "courses": (
            {
                "id": "SPAN1210",
                "code": "SPAN 1210",
                "title": "Elementary Spanish I",
                "credits": 4,
                "terms": ("Fall 2026",),
                "pattern": (("Mon", "09:05", "09:55"), ("Wed", "09:05", "09:55"), ("Fri", "09:05", "09:55")),
            },
            {
                "id": "SPAN1220",
                "code": "SPAN 1220",
                "title": "Elementary Spanish II",
                "credits": 4,
                "terms": ("Spring 2027",),
                "pattern": (("Mon", "10:10", "11:00"), ("Wed", "10:10", "11:00"), ("Fri", "10:10", "11:00")),
            },
            {
                "id": "SPAN1230",
                "code": "SPAN 1230",
                "title": "Intermediate Spanish I",
                "credits": 3,
                "terms": ("Fall 2026",),
                "pattern": (("Mon", "11:15", "12:05"), ("Wed", "11:15", "12:05"), ("Fri", "11:15", "12:05")),
            },
            {
                "id": "SPAN2090",
                "code": "SPAN 2090",
                "title": "Intermediate Spanish II",
                "credits": 3,
                "terms": TERM_OPTIONS,
                "pattern": (("Mon", "12:20", "13:10"), ("Wed", "12:20", "13:10"), ("Fri", "12:20", "13:10")),
            },
        ),
    },
    "FREN": {"name": "French"},
    "GERM": {"name": "German"},
    "ITAL": {"name": "Italian"},
    "JAPAN": {"name": "Japanese"},
    "KOREA": {"name": "Korean"},
    "ARAB": {"name": "Arabic"},
    "CHIN": {"name": "Chinese"},
    "PORT": {"name": "Portuguese"},
}


class ChatMessage(BaseModel):
    role: ChatRole
    content: str = Field(min_length=1)


class CourseHistoryEntry(BaseModel):
    id: str
    courseId: str | None = None
    label: str = Field(min_length=1)
    grade: str = ""


class PartnerProfile(BaseModel):
    id: str
    name: str
    major: str
    courseHistory: list[CourseHistoryEntry] = Field(default_factory=list)
    completedCourseIds: list[str] = Field(default_factory=list)
    completedDistributionCodes: list[str] = Field(default_factory=list)
    fwsCompleted: int = Field(default=0, ge=0, le=2)
    peCoursesCompleted: int = Field(default=0, ge=0, le=2)
    languageCode: str = ""
    preferenceTags: list[str] = Field(default_factory=list)
    lunchWindow: str = "12:00-13:00"
    collaborationGoals: list[str] = Field(default_factory=list)


class StudentProfile(BaseModel):
    college: str = "Arts & Sciences"
    major: str
    concentration: str = ""
    classYear: str = "Rising Sophomore"
    term: str
    maxCredits: int = Field(ge=9, le=22)
    languageCode: str = ""
    courseHistory: list[CourseHistoryEntry] = Field(default_factory=list)
    completedCourseIds: list[str] = Field(default_factory=list)
    completedDistributionCodes: list[str] = Field(default_factory=list)
    popularCourseIds: list[str] = Field(default_factory=list)
    preferenceTags: list[str] = Field(default_factory=list)
    priorCreditIds: list[str] = Field(default_factory=list)
    otherApprovedCredits: int = Field(default=0, ge=0, le=32)
    fwsCompleted: int = Field(default=0, ge=0, le=2)
    peCoursesCompleted: int = Field(default=0, ge=0, le=2)


class PlanningRequest(BaseModel):
    mode: PlanningMode = "solo"
    message: str = Field(min_length=1)
    history: list[ChatMessage] = Field(default_factory=list)
    profile: StudentProfile
    partnerProfile: PartnerProfile | None = None
    filledCourseIds: list[str] = Field(default_factory=list)


class TranscriptImportRequest(BaseModel):
    filename: str = Field(min_length=1)
    mimeType: str = "application/octet-stream"
    contentBase64: str = Field(min_length=1)


class TranscriptImportResponse(BaseModel):
    filename: str
    extractedText: str
    extractionMethod: str


class CourseMeeting(BaseModel):
    day: Day
    start: str
    end: str


class CommunitySignal(BaseModel):
    difficultyLabel: str
    sentimentLabel: str
    workloadLabel: str
    summary: str
    sources: list[str] = Field(default_factory=list)


def default_community_signal() -> CommunitySignal:
    return CommunitySignal(
        difficultyLabel="Moderate",
        sentimentLabel="Limited signal",
        workloadLabel="Varies by section",
        summary="This planner only has a thin seeded read for this course right now.",
        sources=["Seeded demo summary"],
    )


class CourseRecord(BaseModel):
    id: str
    code: str
    title: str
    credits: int
    instructor: str
    description: str
    categories: list[str]
    tags: list[str]
    distributionCodes: list[str] = Field(default_factory=list)
    communitySignal: CommunitySignal = Field(default_factory=default_community_signal)
    majorFit: list[str]
    requirementTags: list[str]
    prerequisites: list[str] = Field(default_factory=list)
    terms: list[str]
    meetingPattern: list[CourseMeeting]
    availability: Availability = "open"
    seatsLeft: int | None = None


class PlannedCourse(BaseModel):
    id: str
    code: str
    title: str
    description: str = ""
    credits: int
    instructor: str
    meetingPattern: list[CourseMeeting]
    meetingSummary: str
    tags: list[str]
    distributionCodes: list[str]
    communitySignal: CommunitySignal
    availability: Availability
    availabilityLabel: str
    reason: str


class CourseRecommendation(PlannedCourse):
    fitScore: int
    prerequisiteStatus: str


class ScheduleOption(BaseModel):
    id: str
    title: str
    summary: str
    focusLabel: str
    totalCredits: int
    warnings: list[str]
    courses: list[PlannedCourse]


class RequirementSignal(BaseModel):
    id: str
    label: str
    status: RequirementStatus
    detail: str


class ValidationCheck(BaseModel):
    id: str
    label: str
    passed: bool
    detail: str


class PlanningResponse(BaseModel):
    transcript: list[ChatMessage]
    agentMessage: str
    plannerHeadline: str
    summaryBullets: list[str]
    detectedPreferences: list[str]
    requirementSignals: list[RequirementSignal]
    validationChecks: list[ValidationCheck]
    collaborationHighlights: list[str]
    recommendations: list[CourseRecommendation]
    scheduleOptions: list[ScheduleOption]
    selectedOptionId: str
    confidenceLabel: str
    confidenceReason: str
    recommendedCreditLoad: int
    creditLoadRationale: str
    advisorFallback: str | None
    sampleDataNote: str
    requestEcho: str


@dataclass(frozen=True)
class PreferenceInsights:
    tags: set[str]
    credit_cap: int
    recommended_credit_load: int
    credit_load_reason: str
    dominant_track: str
    requested_needs: set[str]
    unmet_requirements: set[str]
    filled_course_ids: set[str]


def meetings(*slots: tuple[Day, str, str]) -> list[CourseMeeting]:
    return [CourseMeeting(day=day, start=start, end=end) for day, start, end in slots]


def build_language_course_records() -> list[CourseRecord]:
    course_templates = LANGUAGE_SEQUENCE_DEFINITIONS["SPAN"]["courses"]
    language_records: list[CourseRecord] = []

    for code, definition in LANGUAGE_SEQUENCE_DEFINITIONS.items():
        language_name = str(definition["name"])
        templates = definition.get("courses", course_templates)

        for index, template in enumerate(templates):
            template_id = str(template["id"])
            course_id = template_id if code == "SPAN" else template_id.replace("SPAN", code, 1)
            course_code = str(template["code"]) if code == "SPAN" else str(template["code"]).replace("SPAN", code, 1)
            title = str(template["title"]) if code == "SPAN" else str(template["title"]).replace("Spanish", language_name, 1)
            pattern = template["pattern"]
            prerequisites = [] if index == 0 else [language_records[-1].id if code == "SPAN" else str(templates[index - 1]["id"]).replace("SPAN", code, 1)]

            language_records.append(
                CourseRecord(
                    id=course_id,
                    code=course_code,
                    title=title,
                    credits=int(template["credits"]),
                    instructor="Staff",
                    description=f"{language_name} sequence course used for the planner's language-path recommendations.",
                    categories=["language"],
                    tags=["language", "discussion", code.lower()],
                    distributionCodes=[],
                    majorFit=["Information Science", "Computer Science", "Operations Research and Engineering"],
                    requirementTags=["language"],
                    prerequisites=prerequisites,
                    terms=list(template["terms"]),
                    meetingPattern=meetings(*pattern),
                    availability="open",
                    seatsLeft=18,
                )
            )

    return language_records



COURSE_CATALOG: list[CourseRecord] = [
    CourseRecord(
        id="INFO1200",
        code="INFO 1200",
        title="Information Ethics, Law, and Policy",
        credits=3,
        instructor="Staff",
        description="Introductory Information Science foundation course with ethics and policy framing.",
        categories=["core", "humanities"],
        tags=["ethics", "policy", "discussion"],
        distributionCodes=["ETM-AS"],
        majorFit=["Information Science", "Computer Science"],
        requirementTags=["info_foundation", "distribution"],
        terms=list(TERM_OPTIONS),
        meetingPattern=meetings(("Mon", "10:10", "11:25"), ("Wed", "10:10", "11:25")),
        availability="open",
        seatsLeft=26,
    ),
    CourseRecord(
        id="INFO1260",
        code="INFO 1260",
        title="Choices and Consequences in Computing",
        credits=3,
        instructor="Staff",
        description="Alternative foundation course exploring societal consequences of computing.",
        categories=["core", "humanities"],
        tags=["ethics", "society", "discussion"],
        distributionCodes=["SCD-AS"],
        majorFit=["Information Science", "Computer Science"],
        requirementTags=["info_foundation", "distribution"],
        terms=["Spring 2027"],
        meetingPattern=meetings(("Tue", "09:05", "10:20"), ("Thu", "09:05", "10:20")),
        availability="open",
        seatsLeft=22,
    ),
    CourseRecord(
        id="INFO1300",
        code="INFO 1300",
        title="Designing Technology for Social Impact",
        credits=3,
        instructor="Staff",
        description="Human-centered design and product framing for information systems.",
        categories=["core", "project"],
        tags=["design", "project", "communication"],
        distributionCodes=["SCD-AS"],
        majorFit=["Information Science"],
        requirementTags=["info_core"],
        terms=list(TERM_OPTIONS),
        meetingPattern=meetings(("Tue", "13:25", "14:40"), ("Thu", "13:25", "14:40")),
        availability="open",
        seatsLeft=31,
    ),
    CourseRecord(
        id="INFO2450",
        code="INFO 2450",
        title="Communication and Technology",
        credits=3,
        instructor="Staff",
        description="How communication systems shape teams, organizations, and public life.",
        categories=["core", "writing"],
        tags=["writing", "communication", "society"],
        distributionCodes=["SSC-AS"],
        majorFit=["Information Science"],
        requirementTags=["info_core"],
        terms=list(TERM_OPTIONS),
        meetingPattern=meetings(("Mon", "14:55", "16:10"), ("Wed", "14:55", "16:10")),
        availability="open",
        seatsLeft=18,
    ),
    CourseRecord(
        id="INFO2850",
        code="INFO 2850",
        title="Networks",
        credits=3,
        instructor="Staff",
        description="Network structure, diffusion, and connected systems across social and technical contexts.",
        categories=["core", "technical"],
        tags=["networks", "data", "technical"],
        distributionCodes=["SSC-AS"],
        majorFit=["Information Science", "Computer Science"],
        requirementTags=["networks"],
        terms=list(TERM_OPTIONS),
        meetingPattern=meetings(("Tue", "11:40", "12:55"), ("Thu", "11:40", "12:55")),
        availability="open",
        seatsLeft=24,
    ),
    CourseRecord(
        id="INFO2950",
        code="INFO 2950",
        title="Introduction to Data Science",
        credits=4,
        instructor="Staff",
        description="Python, data wrangling, exploratory analysis, and communication of results.",
        categories=["core", "technical", "project"],
        tags=["data", "project", "analytics"],
        distributionCodes=["SDS-AS"],
        majorFit=["Information Science", "Computer Science", "Operations Research and Engineering"],
        requirementTags=["info_data_core"],
        terms=list(TERM_OPTIONS),
        meetingPattern=meetings(
            ("Tue", "14:55", "16:10"),
            ("Thu", "14:55", "16:10"),
            ("Fri", "13:25", "14:15"),
        ),
        availability="nearly_full",
        seatsLeft=7,
    ),
    CourseRecord(
        id="CS1110",
        code="CS 1110",
        title="Introduction to Computing Using Python",
        credits=4,
        instructor="Staff",
        description="Programming fundamentals in Python for students building quantitative and computational fluency.",
        categories=["core", "technical"],
        tags=["programming", "project", "foundation"],
        distributionCodes=["SMR-AS"],
        majorFit=["Information Science", "Computer Science", "Operations Research and Engineering"],
        requirementTags=["programming"],
        terms=list(TERM_OPTIONS),
        meetingPattern=meetings(("Tue", "09:05", "09:55"), ("Thu", "09:05", "09:55")),
        availability="open",
        seatsLeft=41,
    ),
    CourseRecord(
        id="STSCI2100",
        code="STSCI 2100",
        title="Introduction to Statistical Reasoning",
        credits=4,
        instructor="Staff",
        description="Inference, statistical thinking, and foundations for later data science work.",
        categories=["core", "technical"],
        tags=["statistics", "data", "analytics"],
        distributionCodes=["SDS-AS"],
        majorFit=["Information Science", "Computer Science", "Operations Research and Engineering"],
        requirementTags=["statistics"],
        terms=list(TERM_OPTIONS),
        meetingPattern=meetings(("Tue", "10:10", "11:25"), ("Thu", "10:10", "11:25")),
        availability="open",
        seatsLeft=29,
    ),
    CourseRecord(
        id="MATH1110",
        code="MATH 1110",
        title="Calculus I",
        credits=4,
        instructor="Staff",
        description="Differential calculus for students who still need the major's calculus requirement.",
        categories=["core", "technical"],
        tags=["math", "technical", "foundation"],
        distributionCodes=["SMR-AS"],
        majorFit=["Information Science", "Computer Science", "Operations Research and Engineering"],
        requirementTags=["calculus"],
        terms=list(TERM_OPTIONS),
        meetingPattern=meetings(("Tue", "13:25", "14:40"), ("Thu", "13:25", "14:40")),
        availability="open",
        seatsLeft=36,
    ),
    CourseRecord(
        id="MATH1120",
        code="MATH 1120",
        title="Calculus II",
        credits=4,
        instructor="Staff",
        description="Follow-on calculus course that extends the quantitative runway for students who already completed MATH 1110.",
        categories=["technical", "elective"],
        tags=["math", "technical", "foundation"],
        distributionCodes=["SMR-AS"],
        majorFit=["Information Science", "Computer Science", "Operations Research and Engineering"],
        requirementTags=[],
        prerequisites=["MATH1110"],
        terms=["Fall 2026"],
        meetingPattern=meetings(("Tue", "10:10", "11:25"), ("Thu", "10:10", "11:25")),
        availability="open",
        seatsLeft=28,
    ),
    CourseRecord(
        id="MATH2310",
        code="MATH 2310",
        title="Linear Algebra for Data Science",
        credits=4,
        instructor="Staff",
        description="Linear algebra course that emphasizes matrices, transformations, and decomposition ideas through a data science lens.",
        categories=["technical", "elective"],
        tags=["math", "data", "linear-algebra"],
        distributionCodes=["SMR-AS"],
        majorFit=["Information Science", "Computer Science", "Operations Research and Engineering"],
        requirementTags=[],
        prerequisites=["MATH1110"],
        terms=["Fall 2026"],
        meetingPattern=meetings(("Tue", "11:40", "12:55"), ("Thu", "11:40", "12:55")),
        availability="open",
        seatsLeft=25,
    ),
    CourseRecord(
        id="MATH2940",
        code="MATH 2940",
        title="Linear Algebra for Engineers",
        credits=4,
        instructor="Staff",
        description="Engineering-oriented linear algebra path that sits in Cornell's overlapping-credit linear algebra family.",
        categories=["technical", "elective"],
        tags=["math", "linear-algebra", "engineering"],
        distributionCodes=["SMR-AS"],
        majorFit=["Computer Science", "Operations Research and Engineering"],
        requirementTags=[],
        prerequisites=["MATH1120"],
        terms=["Fall 2026"],
        meetingPattern=meetings(
            ("Mon", "10:10", "11:00"),
            ("Wed", "10:10", "11:00"),
            ("Fri", "10:10", "11:00"),
        ),
        availability="open",
        seatsLeft=32,
    ),
    CourseRecord(
        id="CS2110",
        code="CS 2110",
        title="Object-Oriented Programming and Data Structures",
        credits=4,
        instructor="Staff",
        description="Intermediate software development course that builds on intro programming with data structures and algorithmic thinking.",
        categories=["technical", "elective"],
        tags=["programming", "technical", "software"],
        distributionCodes=[],
        majorFit=["Information Science", "Computer Science"],
        requirementTags=[],
        prerequisites=["CS1110"],
        terms=["Fall 2026"],
        meetingPattern=meetings(("Tue", "10:10", "11:25"), ("Thu", "10:10", "11:25")),
        availability="open",
        seatsLeft=33,
    ),
    CourseRecord(
        id="CS2800",
        code="CS 2800",
        title="Mathematical Foundations of Computing",
        credits=4,
        instructor="Staff",
        description="Discrete math and proof-oriented foundation course often taken after programming and early calculus work.",
        categories=["technical", "elective"],
        tags=["math", "technical", "proof"],
        distributionCodes=["SMR-AS"],
        majorFit=["Information Science", "Computer Science", "Operations Research and Engineering"],
        requirementTags=[],
        prerequisites=["CS1110", "MATH1110"],
        terms=["Fall 2026"],
        meetingPattern=meetings(("Mon", "09:05", "09:55"), ("Wed", "09:05", "09:55"), ("Fri", "09:05", "09:55")),
        availability="open",
        seatsLeft=24,
    ),
    CourseRecord(
        id="INFO3160",
        code="INFO 3160",
        title="AI-Assisted Programming Design",
        credits=3,
        instructor="Staff",
        description="Explores human-AI interaction in programming systems and how AI tools change software design workflows.",
        categories=["technical", "elective", "project"],
        tags=["ai", "project", "design"],
        distributionCodes=[],
        majorFit=["Information Science", "Computer Science"],
        requirementTags=[],
        prerequisites=["INFO1300"],
        terms=["Fall 2026"],
        meetingPattern=meetings(("Mon", "10:10", "11:25"), ("Wed", "10:10", "11:25")),
        availability="open",
        seatsLeft=22,
    ),
    CourseRecord(
        id="INFO3170",
        code="INFO 3170",
        title="Understanding AI and Society",
        credits=3,
        instructor="Staff",
        description="Examines how AI systems affect labor, education, policy, and everyday social life.",
        categories=["elective", "humanities"],
        tags=["ai", "society", "discussion"],
        distributionCodes=[],
        majorFit=["Information Science"],
        requirementTags=[],
        terms=["Fall 2026"],
        meetingPattern=meetings(("Tue", "11:40", "12:55"), ("Thu", "11:40", "12:55")),
        availability="open",
        seatsLeft=26,
    ),
    CourseRecord(
        id="INFO3312",
        code="INFO 3312",
        title="Data Communication",
        credits=3,
        instructor="Staff",
        description="Visualization and storytelling course for communicating data-driven findings to different audiences.",
        categories=["technical", "elective"],
        tags=["data", "communication", "analysis"],
        distributionCodes=[],
        majorFit=["Information Science"],
        requirementTags=["data_concentration"],
        prerequisites=["INFO2950"],
        terms=["Fall 2026"],
        meetingPattern=meetings(("Tue", "13:25", "14:40"), ("Thu", "13:25", "14:40")),
        availability="open",
        seatsLeft=18,
    ),
    *build_language_course_records(),
    CourseRecord(
        id="ENGL1167",
        code="ENGL 1167",
        title="FWS: Writing Data, Culture, and Technology",
        credits=3,
        instructor="Staff",
        description="Writing-intensive seminar that also gives a useful humanities counterweight.",
        categories=["writing", "humanities"],
        tags=["writing", "discussion", "society"],
        distributionCodes=["ALC-AS"],
        majorFit=["Information Science", "Computer Science"],
        requirementTags=["fws", "distribution"],
        terms=list(TERM_OPTIONS),
        meetingPattern=meetings(
            ("Mon", "11:15", "12:05"),
            ("Wed", "11:15", "12:05"),
            ("Fri", "11:15", "12:05"),
        ),
        availability="open",
        seatsLeft=12,
    ),
    CourseRecord(
        id="EAS1540",
        code="EAS 1540",
        title="Introductory Oceanography",
        credits=3,
        instructor="Staff",
        description="Large-enrollment oceanography lecture that works well as a broadly accessible science elective.",
        categories=["science", "elective", "popular"],
        tags=["science", "lecture", "popular", "climate"],
        distributionCodes=["PHS-AS"],
        majorFit=["Information Science", "Computer Science", "Operations Research and Engineering"],
        requirementTags=["distribution"],
        terms=["Fall 2026"],
        meetingPattern=meetings(("Mon", "11:15", "12:05"), ("Wed", "11:15", "12:05"), ("Fri", "11:15", "12:05")),
        availability="open",
        seatsLeft=124,
    ),
    CourseRecord(
        id="PSYCH1101",
        code="PSYCH 1101",
        title="Introduction to Psychology",
        credits=3,
        instructor="Staff",
        description="Broad survey course covering the scientific study of the mind and behavior.",
        categories=["social_science", "elective", "popular"],
        tags=["psychology", "lecture", "popular", "society"],
        distributionCodes=["SSC-AS"],
        majorFit=["Information Science", "Computer Science", "Operations Research and Engineering"],
        requirementTags=["distribution"],
        terms=list(TERM_OPTIONS),
        meetingPattern=meetings(("Tue", "11:40", "12:55"), ("Thu", "11:40", "12:55")),
        availability="open",
        seatsLeft=88,
    ),
    CourseRecord(
        id="ANTHR2310",
        code="ANTHR 2310",
        title="The Natural History of Chimpanzees and the Origins of Politics",
        credits=3,
        instructor="Staff",
        description="Interdisciplinary elective connecting primate behavior, politics, culture, and human evolution.",
        categories=["science", "elective", "popular"],
        tags=["biology", "politics", "popular", "reading"],
        distributionCodes=["BIO-AS"],
        majorFit=["Information Science", "Computer Science", "Operations Research and Engineering"],
        requirementTags=["distribution"],
        terms=["Fall 2026"],
        meetingPattern=meetings(("Mon", "11:15", "12:05"), ("Wed", "11:15", "12:05"), ("Fri", "11:15", "12:05")),
        availability="open",
        seatsLeft=32,
    ),
    CourseRecord(
        id="HADM4300",
        code="HADM 4300",
        title="Introduction to Wines",
        credits=2,
        instructor="Staff",
        description="Well-known Cornell elective introducing wine regions, labels, flavor, and pairing vocabulary.",
        categories=["elective", "popular"],
        tags=["wine", "popular", "culture"],
        distributionCodes=[],
        majorFit=["Information Science", "Computer Science", "Operations Research and Engineering"],
        requirementTags=[],
        terms=["Fall 2026"],
        meetingPattern=meetings(("Wed", "14:55", "16:50")),
        availability="nearly_full",
        seatsLeft=11,
    ),
    CourseRecord(
        id="STS3440",
        code="STS 3440",
        title="Data Ethics in Society",
        credits=3,
        instructor="Staff",
        description="Ethics and accountability for data-driven systems.",
        categories=["humanities", "ethics"],
        tags=["ethics", "data", "society"],
        distributionCodes=["ETM-AS"],
        majorFit=["Information Science", "Computer Science", "Operations Research and Engineering"],
        requirementTags=["distribution"],
        terms=list(TERM_OPTIONS),
        meetingPattern=meetings(("Tue", "14:55", "16:10"), ("Thu", "14:55", "16:10")),
        availability="open",
        seatsLeft=14,
    ),
    CourseRecord(
        id="DEA1500",
        code="DEA 1500",
        title="Design Thinking and Visual Communication",
        credits=3,
        instructor="Staff",
        description="Studio-based prototyping and communication practice.",
        categories=["project", "studio"],
        tags=["design", "project", "communication"],
        distributionCodes=["ALC-AS"],
        majorFit=["Information Science"],
        requirementTags=["distribution"],
        terms=list(TERM_OPTIONS),
        meetingPattern=meetings(("Mon", "10:10", "11:25"), ("Wed", "10:10", "11:25")),
        availability="open",
        seatsLeft=10,
    ),
    CourseRecord(
        id="INFO3350",
        code="INFO 3350",
        title="Text Mining History and Literature",
        credits=3,
        instructor="Staff",
        description="Upper-level text analysis course that becomes viable after INFO 2950.",
        categories=["technical", "elective"],
        tags=["data", "project", "analysis"],
        distributionCodes=["SDS-AS"],
        majorFit=["Information Science"],
        requirementTags=["data_concentration"],
        prerequisites=["INFO2950"],
        terms=["Fall 2026"],
        meetingPattern=meetings(("Mon", "09:05", "09:55"), ("Wed", "09:05", "09:55"), ("Fri", "09:05", "09:55")),
        availability="open",
        seatsLeft=18,
    ),
    CourseRecord(
        id="INFO3450",
        code="INFO 3450",
        title="Human-Computer Interaction Design",
        credits=3,
        instructor="Staff",
        description="User experience design course focused on human-centered methods, prototyping, and interface critique.",
        categories=["elective", "project", "studio"],
        tags=["design", "project", "ux"],
        distributionCodes=[],
        majorFit=["Information Science"],
        requirementTags=[],
        prerequisites=["INFO1300"],
        terms=["Fall 2026"],
        meetingPattern=meetings(("Tue", "14:55", "16:10")),
        availability="open",
        seatsLeft=20,
    ),
    CourseRecord(
        id="INFO3900",
        code="INFO 3900",
        title="Causal Inference",
        credits=3,
        instructor="Staff",
        description="Applied causal reasoning course for students who already have introductory data and statistics preparation.",
        categories=["technical", "elective"],
        tags=["data", "statistics", "analysis"],
        distributionCodes=[],
        majorFit=["Information Science", "Operations Research and Engineering"],
        requirementTags=["data_concentration"],
        prerequisites=["INFO2950", "STSCI2100"],
        terms=["Fall 2026"],
        meetingPattern=meetings(("Tue", "09:05", "09:55"), ("Thu", "09:05", "09:55")),
        availability="open",
        seatsLeft=17,
    ),
    CourseRecord(
        id="HIST1200",
        code="HIST 1200",
        title="Global Histories of Science and Technology",
        credits=3,
        instructor="Staff",
        description="Broad historical analysis elective that adds context for technology-minded students.",
        categories=["humanities", "elective"],
        tags=["history", "society", "reading"],
        distributionCodes=["HST-AS", "GLC-AS"],
        majorFit=["Information Science", "Computer Science"],
        requirementTags=["distribution"],
        terms=list(TERM_OPTIONS),
        meetingPattern=meetings(("Mon", "12:20", "13:10"), ("Wed", "12:20", "13:10"), ("Fri", "12:20", "13:10")),
        availability="open",
        seatsLeft=19,
    ),
    CourseRecord(
        id="AMST1595",
        code="AMST 1595",
        title="Power, Identity, and Everyday Media",
        credits=3,
        instructor="Staff",
        description="Discussion-heavy elective that can fill social difference and global perspective space.",
        categories=["humanities", "elective"],
        tags=["society", "discussion", "media"],
        distributionCodes=["SCD-AS", "GLC-AS"],
        majorFit=["Information Science"],
        requirementTags=["distribution"],
        terms=list(TERM_OPTIONS),
        meetingPattern=meetings(("Tue", "13:25", "14:40"), ("Thu", "13:25", "14:40")),
        availability="open",
        seatsLeft=16,
    ),
    CourseRecord(
        id="ASTRO1101",
        code="ASTRO 1101",
        title="The Solar System and Beyond",
        credits=3,
        instructor="Staff",
        description="Physical science elective that keeps a lighter technical flavor without major prerequisites.",
        categories=["science", "elective"],
        tags=["science", "quantitative", "lecture", "popular"],
        distributionCodes=["PHS-AS"],
        majorFit=["Information Science", "Operations Research and Engineering"],
        requirementTags=["distribution"],
        terms=list(TERM_OPTIONS),
        meetingPattern=meetings(("Tue", "11:40", "12:55"), ("Thu", "11:40", "12:55")),
        availability="open",
        seatsLeft=23,
    ),
]

COMMUNITY_SIGNAL_LIBRARY = {
    "INFO1200": CommunitySignal(
        difficultyLabel="Moderate",
        sentimentLabel="Positive",
        workloadLabel="Steady reading and writing",
        summary="Students usually describe this as thoughtful rather than brutal, with weekly writing and policy discussion carrying most of the work.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "INFO1260": CommunitySignal(
        difficultyLabel="Moderate",
        sentimentLabel="Positive",
        workloadLabel="Conceptual essays",
        summary="The community read is that it is manageable if you stay on top of reflection-heavy assignments and class discussion.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "INFO1300": CommunitySignal(
        difficultyLabel="Moderate",
        sentimentLabel="Positive",
        workloadLabel="Project spikes",
        summary="Usually framed as engaging and team-oriented, with occasional crunch around design deliverables instead of nonstop exams.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "INFO2450": CommunitySignal(
        difficultyLabel="Moderate",
        sentimentLabel="Mixed-to-positive",
        workloadLabel="Reading plus reflective writing",
        summary="Students often call this fair but discussion-heavy, especially if you do not love weekly writing and participation.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "INFO2850": CommunitySignal(
        difficultyLabel="Moderate",
        sentimentLabel="Positive",
        workloadLabel="Concept-heavy problem sets",
        summary="The general read is that it is more conceptual than punishing, though it still takes steady attention if networks is new to you.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "INFO2950": CommunitySignal(
        difficultyLabel="Challenging",
        sentimentLabel="Very positive",
        workloadLabel="Project-heavy with weekly coding",
        summary="Student chatter usually treats this as high value and very worth taking, but definitely not as a light class once the projects ramp up.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "CS1110": CommunitySignal(
        difficultyLabel="Moderate",
        sentimentLabel="Very positive",
        workloadLabel="Steady weekly coding",
        summary="The common read is that it is one of the cleaner technical foundations at Cornell if you keep pace every week.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "STSCI2100": CommunitySignal(
        difficultyLabel="Moderate",
        sentimentLabel="Mixed-to-positive",
        workloadLabel="Quiz and exam steady state",
        summary="Students usually describe this as manageable but not effortless, with a predictable stream of stats practice and assessments.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "MATH1110": CommunitySignal(
        difficultyLabel="Challenging",
        sentimentLabel="Mixed",
        workloadLabel="Fast problem-set pace",
        summary="The course has a reputation for moving quickly, so it tends to feel heavier than its schedule might suggest.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "ENGL1167": CommunitySignal(
        difficultyLabel="Lighter",
        sentimentLabel="Positive",
        workloadLabel="Reading and workshop writing",
        summary="This usually reads as one of the more manageable ways to finish the second FWS while still getting strong feedback.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "EAS1540": CommunitySignal(
        difficultyLabel="Lighter",
        sentimentLabel="Very positive",
        workloadLabel="Big-lecture reading and exams",
        summary="Students usually describe it as a very approachable science elective with a memorable professor and lighter math than they expected.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "PSYCH1101": CommunitySignal(
        difficultyLabel="Moderate",
        sentimentLabel="Very positive",
        workloadLabel="Large-lecture exam rhythm",
        summary="The usual read is that it is engaging and famous for a reason, though the size of the class means the workload still depends on staying ahead of exams.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "ANTHR2310": CommunitySignal(
        difficultyLabel="Lighter",
        sentimentLabel="Very positive",
        workloadLabel="Reading plus lecture discussion",
        summary="Students tend to frame this as one of the more distinctive Cornell electives, with interesting content and a manageable pace if you keep up with the reading.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "HADM4300": CommunitySignal(
        difficultyLabel="Lighter",
        sentimentLabel="Very positive",
        workloadLabel="Weekly tasting and light studying",
        summary="The community read is that it is iconic, social, and memorable rather than academically punishing, though it is not always easy to get a seat.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "STS3440": CommunitySignal(
        difficultyLabel="Lighter",
        sentimentLabel="Positive",
        workloadLabel="Reading discussion cadence",
        summary="Students often describe it as approachable if you enjoy discussion and ethics framing more than technical grind.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "DEA1500": CommunitySignal(
        difficultyLabel="Moderate",
        sentimentLabel="Positive",
        workloadLabel="Studio critiques and projects",
        summary="The workload tends to come in bursts around critiques, but the class is usually seen as energizing rather than punishing.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "INFO3350": CommunitySignal(
        difficultyLabel="Challenging",
        sentimentLabel="Positive",
        workloadLabel="Upper-level project ramp",
        summary="Students typically flag this as rewarding but demanding once the analysis projects and technical depth arrive.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "HIST1200": CommunitySignal(
        difficultyLabel="Lighter",
        sentimentLabel="Positive",
        workloadLabel="Reading-heavy but predictable",
        summary="The community read is that it is a calmer humanities option as long as you are comfortable keeping up with reading.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "AMST1595": CommunitySignal(
        difficultyLabel="Lighter",
        sentimentLabel="Mixed-to-positive",
        workloadLabel="Discussion and short responses",
        summary="Students usually call this very doable, though the value depends on whether you like seminar-style conversation.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "ASTRO1101": CommunitySignal(
        difficultyLabel="Moderate",
        sentimentLabel="Positive",
        workloadLabel="Lecture and exam rhythm",
        summary="This often gets described as a cleaner science elective than the heavier quantitative core classes, even if it still takes studying.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "MATH1120": CommunitySignal(
        difficultyLabel="Challenging",
        sentimentLabel="Mixed",
        workloadLabel="Fast problem-set pace",
        summary="Students usually treat this as a real step up from Calc I, especially once the integration techniques and series work arrive.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "CS2110": CommunitySignal(
        difficultyLabel="Challenging",
        sentimentLabel="Positive",
        workloadLabel="Programming assignments with weekly momentum",
        summary="The common read is that this is a very useful follow-up to intro programming, but definitely one that rewards staying ahead of the programming work.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "CS2800": CommunitySignal(
        difficultyLabel="Challenging",
        sentimentLabel="Mixed-to-positive",
        workloadLabel="Proof-heavy and concept-dense",
        summary="Students tend to describe this as the course where computing math becomes more abstract, so it is valuable but not especially light.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "INFO3160": CommunitySignal(
        difficultyLabel="Moderate",
        sentimentLabel="Positive",
        workloadLabel="Project-based with AI-tool experimentation",
        summary="This usually reads as an exploratory design course rather than a pure coding grind, with hands-on work around AI-assisted workflows.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "INFO3170": CommunitySignal(
        difficultyLabel="Lighter",
        sentimentLabel="Positive",
        workloadLabel="Reading and discussion cadence",
        summary="Students typically frame this as an accessible way to build an AI-and-society perspective without taking on a heavy technical load.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "INFO3312": CommunitySignal(
        difficultyLabel="Moderate",
        sentimentLabel="Very positive",
        workloadLabel="Visualization projects and communication assignments",
        summary="The community read is that it feels practical and portfolio-friendly, especially for students who want to present data more clearly.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "INFO3450": CommunitySignal(
        difficultyLabel="Moderate",
        sentimentLabel="Very positive",
        workloadLabel="Studio critiques and design sprints",
        summary="Students usually describe this as engaging and design-heavy, with workload spikes around prototypes rather than nonstop exams.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
    "INFO3900": CommunitySignal(
        difficultyLabel="Challenging",
        sentimentLabel="Positive",
        workloadLabel="Stats-heavy analytical assignments",
        summary="This tends to read as rewarding but more technical, especially for students still building confidence with inference and statistical reasoning.",
        sources=["Rate My Professors themes", "r/Cornell chatter"],
    ),
}

for course in COURSE_CATALOG:
    course.communitySignal = COMMUNITY_SIGNAL_LIBRARY.get(course.id, default_community_signal())

COURSE_CATALOG_BY_ID = {course.id: course for course in COURSE_CATALOG}
COURSE_ID_BY_COMPACT_CODE = {
    **{re.sub(r"[^A-Z0-9]+", "", course.code.upper()): course.id for course in COURSE_CATALOG},
    **HISTORY_COURSE_ID_ALIASES,
}
LANGUAGE_CODES = tuple(LANGUAGE_SEQUENCE_DEFINITIONS.keys())

GRADE_POINTS = {
    "A+": 4.0,
    "A": 4.0,
    "A-": 3.7,
    "B+": 3.3,
    "B": 3.0,
    "B-": 2.7,
    "C+": 2.3,
    "C": 2.0,
    "C-": 1.7,
    "D+": 1.3,
    "D": 1.0,
    "D-": 0.7,
    "F": 0.0,
}

PREFERENCE_LABELS = {
    "data": "data science momentum",
    "finish_language": "finish the language requirement",
    "second_fws": "leave room for a second FWS",
    "lighter_load": "lighter workload",
    "avoid_mornings": "no early mornings",
    "no_friday": "no Friday classes",
    "compact": "compact week",
    "project": "project-based work",
}

PREFERENCE_KEYWORDS = {
    "data": ["data", "analytics", "statistics", "stats", "data science"],
    "finish_language": ["language", "spanish", "french", "german", "span 1230", "span 2090", "finish spanish"],
    "second_fws": ["second fws", "second writing seminar", "writing seminar", "fws"],
    "lighter_load": ["lighter", "manageable", "breathe", "not too heavy"],
    "avoid_mornings": [
        "no morning",
        "avoid morning",
        "after 10",
        "after ten",
        "not before 10",
        "not before ten",
        "avoid 9am",
        "no early",
    ],
    "no_friday": ["no friday", "avoid friday", "friday free", "free friday"],
    "compact": ["compact", "back to back", "fewer days", "few days"],
    "project": ["project", "hands on", "build", "portfolio", "studio"],
}

REQUIREMENT_LABELS = {
    "info_foundation": "INFO foundation",
    "info_data_core": "INFO 2950 / 2951 core",
    "networks": "Networks core",
    "programming": "Programming requirement",
    "statistics": "Statistics requirement",
    "calculus": "Calculus requirement",
    "fws": "First-year writing seminars",
    "language": "Language requirement",
}

REQUIREMENT_DETAILS = {
    "info_foundation": "Take INFO 1200 or INFO 1260 to finish the remaining introductory Info Sci foundation.",
    "info_data_core": "INFO 2950 is the cleanest next unlock for the data science concentration path.",
    "networks": "You still need the networks/core social systems requirement later.",
    "programming": "CS 1110 unlocks the programming prerequisite chain for later Info Sci data work.",
    "statistics": "Statistics keeps the data science concentration on schedule.",
    "calculus": "Calculus is still outstanding and can be swapped in if you want the math hedge earlier.",
    "fws": "Writing is still being tracked as a college-level requirement in this planner view.",
    "language": "The planner tracks the next language course in sequence instead of assuming one fixed language requirement course.",
}

VARIANT_CONFIG = (
    {
        "id": "launch-path",
        "title": "Data science launch",
        "focusLabel": "Recommended next step",
        "target_credits": 15,
        "priority_requirements": {"info_data_core", "programming", "statistics", "language"},
        "priority_courses": {"INFO2950", "CS1110", "STSCI2100"},
    },
    {
        "id": "balance-path",
        "title": "College balance path",
        "focusLabel": "Requirement cleanup",
        "target_credits": 14,
        "priority_requirements": {"info_data_core", "programming", "language", "fws"},
        "priority_courses": {"INFO2950", "CS1110", "ENGL1167"},
    },
    {
        "id": "quant-path",
        "title": "Quant foundation path",
        "focusLabel": "Math hedge",
        "target_credits": 15,
        "priority_requirements": {"info_data_core", "programming", "calculus", "language"},
        "priority_courses": {"INFO2950", "CS1110", "MATH1110"},
    },
)

POPULAR_VARIANT_BASE = {
    "focusLabel": "Popular elective fit",
    "target_credits": 15,
}
AUTOMATIC_POPULAR_EXCLUDED_IDS = {"EAS1540"}
COLLABORATION_MAJOR = "Information Science"

PARTNER_PRESETS = {
    "maya": PartnerProfile(
        id="maya",
        name="Maya",
        major=COLLABORATION_MAJOR,
        preferenceTags=["project", "compact", "no_friday"],
        lunchWindow="12:00-13:00",
        collaborationGoals=["shared class", "shared lunch", "same rhythm"],
    ),
    "leo": PartnerProfile(
        id="leo",
        name="Leo",
        major=COLLABORATION_MAJOR,
        preferenceTags=["data", "compact"],
        lunchWindow="13:00-14:00",
        collaborationGoals=["shared lunch", "same rhythm"],
    ),
}

app = FastAPI(title="SchedulerSync API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def normalize_text(value: str) -> str:
    return re.sub(r"[^a-z0-9\s]", " ", value.lower())


def to_minutes(time_text: str) -> int:
    hours, minutes = time_text.split(":")
    return int(hours) * 60 + int(minutes)


def parse_window(window_text: str) -> tuple[int, int]:
    start_text, end_text = window_text.split("-")
    return to_minutes(start_text), to_minutes(end_text)


def format_time_label(time_text: str) -> str:
    hours, minutes = map(int, time_text.split(":"))
    suffix = "AM" if hours < 12 else "PM"
    display_hours = hours % 12 or 12
    return f"{display_hours}:{minutes:02d} {suffix}"


def format_meeting_summary(meeting_pattern: list[CourseMeeting]) -> str:
    days = "/".join(meeting.day for meeting in meeting_pattern)
    start = format_time_label(meeting_pattern[0].start)
    end = format_time_label(meeting_pattern[0].end)
    return f"{days} {start} - {end}"


def completed_with_equivalent(completed_ids: set[str], equivalents: set[str]) -> bool:
    return bool(completed_ids & equivalents)


def matching_course_group(
    course_id: str,
    groups: tuple[frozenset[str], ...],
) -> frozenset[str] | None:
    for group in groups:
        if course_id in group:
            return group
    return None


def has_completed_non_core_overlap(course_id: str, completed_ids: set[str]) -> bool:
    overlap_group = matching_course_group(course_id, NON_CORE_CREDIT_OVERLAP_GROUPS)
    return overlap_group is not None and bool(overlap_group & completed_ids)


def has_selected_non_core_overlap(course_id: str, selected: list[CourseRecord]) -> bool:
    overlap_group = matching_course_group(course_id, NON_CORE_CREDIT_OVERLAP_GROUPS)
    return overlap_group is not None and any(existing.id in overlap_group for existing in selected)


def prerequisites_satisfied(course: CourseRecord, completed_ids: set[str]) -> bool:
    return all(requirement in completed_ids for requirement in course.prerequisites)


def course_starts_before(course: CourseRecord, threshold: str) -> bool:
    cutoff = to_minutes(threshold)
    return any(to_minutes(meeting.start) < cutoff for meeting in course.meetingPattern)


def course_has_day(course: CourseRecord, day: Day) -> bool:
    return any(meeting.day == day for meeting in course.meetingPattern)


def unique_days(course: CourseRecord) -> set[Day]:
    return {meeting.day for meeting in course.meetingPattern}


def courses_conflict(first: CourseRecord, second: CourseRecord) -> bool:
    for left in first.meetingPattern:
        for right in second.meetingPattern:
            if left.day != right.day:
                continue
            if to_minutes(left.start) < to_minutes(right.end) and to_minutes(right.start) < to_minutes(left.end):
                return True
    return False


def extract_credit_cap(text: str, fallback: int) -> int:
    patterns = (
        r"(?:max|maximum|cap(?:ped)?(?:\s+me)?|keep me at|at most|no more than|under)\s*(\d{1,2})\s*credits?",
        r"(\d{1,2})\s*credits?\s*(?:or below|or less|max|maximum)",
    )
    for pattern in patterns:
        match = re.search(pattern, text)
        if match:
            return int(match.group(1))
    return fallback


def course_availability(course: CourseRecord, filled_course_ids: set[str]) -> Availability:
    if course.id in filled_course_ids:
        return "full"
    return course.availability


def availability_label(course: CourseRecord, filled_course_ids: set[str]) -> str:
    status = course_availability(course, filled_course_ids)
    if status == "full":
        return "Full in this demo"
    if status == "nearly_full":
        return f"Nearly full ({course.seatsLeft or 0} seats left)"
    return f"Open ({course.seatsLeft or 0} seats left)"


TRANSCRIPT_TEXT_SUFFIXES = {".txt", ".csv"}
TRANSCRIPT_PDF_SUFFIXES = {".pdf"}
TRANSCRIPT_IMAGE_SUFFIXES = {".png", ".jpg", ".jpeg", ".heic", ".webp"}
TRANSCRIPT_UPLOAD_SUFFIXES = (
    TRANSCRIPT_TEXT_SUFFIXES | TRANSCRIPT_PDF_SUFFIXES | TRANSCRIPT_IMAGE_SUFFIXES
)


def transcript_suffix(filename: str, mime_type: str) -> str:
    suffix = Path(filename).suffix.lower()
    if suffix in TRANSCRIPT_UPLOAD_SUFFIXES:
        return suffix

    if mime_type == "application/pdf":
        return ".pdf"
    if mime_type.startswith("image/"):
        subtype = mime_type.split("/", 1)[1].lower()
        return {
            "jpeg": ".jpg",
            "jpg": ".jpg",
            "png": ".png",
            "heic": ".heic",
            "webp": ".webp",
        }.get(subtype, ".png")
    if mime_type.startswith("text/"):
        return ".txt"

    return suffix


def decode_transcript_upload(payload: TranscriptImportRequest) -> tuple[bytes, str]:
    suffix = transcript_suffix(payload.filename, payload.mimeType)
    if suffix not in TRANSCRIPT_UPLOAD_SUFFIXES:
        raise HTTPException(
            status_code=422,
            detail="Upload a transcript screenshot, PDF, or plain-text export so SchedulerSync can parse it.",
        )

    try:
        content = base64.b64decode(payload.contentBase64, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise HTTPException(status_code=422, detail="That transcript file could not be decoded.") from exc

    if not content:
        raise HTTPException(status_code=422, detail="That transcript file appears to be empty.")

    return content, suffix


def transcript_extraction_method(suffix: str) -> str:
    if suffix in TRANSCRIPT_TEXT_SUFFIXES:
        return "plain-text import"
    if suffix in TRANSCRIPT_PDF_SUFFIXES:
        return "native macOS PDF extraction"
    return "native macOS OCR"


def extract_transcript_text(payload: TranscriptImportRequest) -> TranscriptImportResponse:
    content, suffix = decode_transcript_upload(payload)

    if suffix in TRANSCRIPT_TEXT_SUFFIXES:
        try:
            extracted_text = content.decode("utf-8")
        except UnicodeDecodeError:
            extracted_text = content.decode("utf-8", errors="ignore")

        extracted_text = extracted_text.strip()
        if not extracted_text:
            raise HTTPException(status_code=422, detail="SchedulerSync could not find readable text in that transcript file.")

        return TranscriptImportResponse(
            filename=payload.filename,
            extractedText=extracted_text,
            extractionMethod=transcript_extraction_method(suffix),
        )

    script_path = Path(__file__).resolve().parents[1] / "scripts" / "extract_transcript_text.jxa"
    if not script_path.exists():
        raise HTTPException(status_code=500, detail="The local transcript extraction script is missing from this SchedulerSync build.")

    temporary_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as temporary_file:
            temporary_file.write(content)
            temporary_path = Path(temporary_file.name)

        extraction = subprocess.run(
            ["/usr/bin/osascript", "-l", "JavaScript", str(script_path), str(temporary_path)],
            capture_output=True,
            text=True,
            timeout=120,
            check=False,
        )
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=500,
            detail="macOS transcript extraction is not available on this machine, so transcript import cannot run yet.",
        ) from exc
    except subprocess.TimeoutExpired as exc:
        raise HTTPException(
            status_code=504,
            detail="Transcript import took too long. Try a smaller screenshot or a cleaner transcript PDF.",
        ) from exc
    finally:
        if temporary_path is not None:
            temporary_path.unlink(missing_ok=True)

    if extraction.returncode != 0:
        stderr = extraction.stderr.strip()
        fallback_detail = (
            "SchedulerSync could not read that screenshot with local macOS OCR on this machine. "
            "Try a transcript PDF, the quick paste box, or manual entry instead."
            if suffix in TRANSCRIPT_IMAGE_SUFFIXES
            else "SchedulerSync could not extract readable transcript text from that file."
        )
        raise HTTPException(
            status_code=422,
            detail=stderr or fallback_detail,
        )

    extracted_text = extraction.stdout.strip()
    if not extracted_text:
        raise HTTPException(
            status_code=422,
            detail="SchedulerSync could not find readable transcript text in that file.",
        )

    return TranscriptImportResponse(
        filename=payload.filename,
        extractedText=extracted_text,
        extractionMethod=transcript_extraction_method(suffix),
    )


def get_language_sequence(language_code: str) -> tuple[dict[str, object], ...]:
    if not language_code or language_code not in LANGUAGE_SEQUENCE_DEFINITIONS:
        return ()

    definition = LANGUAGE_SEQUENCE_DEFINITIONS[language_code]
    templates = definition.get("courses", LANGUAGE_SEQUENCE_DEFINITIONS["SPAN"]["courses"])
    normalized_sequence: list[dict[str, object]] = []

    for template in templates:
        template_id = str(template["id"])
        normalized_sequence.append(
            {
                "id": template_id if language_code == "SPAN" else template_id.replace("SPAN", language_code, 1),
                "code": str(template["code"]) if language_code == "SPAN" else str(template["code"]).replace("SPAN", language_code, 1),
                "title": str(template["title"]) if language_code == "SPAN" else str(template["title"]).replace("Spanish", str(definition["name"]), 1),
            }
        )

    return tuple(normalized_sequence)


def infer_course_id_from_label(label: str) -> str | None:
    for subject, number in re.findall(r"\b([A-Z]+)\s*(\d{4})\b", label.upper()):
        compact_code = f"{subject}{number}"
        if compact_code in COURSE_ID_BY_COMPACT_CODE:
            return COURSE_ID_BY_COMPACT_CODE[compact_code]

    return None


def resolved_history_course_id(entry: CourseHistoryEntry) -> str | None:
    return entry.courseId or infer_course_id_from_label(entry.label)


def infer_history_language_code(entry: CourseHistoryEntry) -> str | None:
    course_id = resolved_history_course_id(entry)
    if course_id:
        for language_code in LANGUAGE_CODES:
            if course_id.startswith(language_code):
                return language_code

    prefix_match = re.search(r"\b([A-Z]+)\s*\d{4}\b", entry.label.upper())
    if prefix_match:
        prefix = prefix_match.group(1)
        if prefix in LANGUAGE_SEQUENCE_DEFINITIONS:
            return prefix

    return None


def active_language_code(profile: StudentProfile) -> str:
    language_counts: dict[str, int] = {}
    language_order: list[str] = []

    for entry in profile.courseHistory:
        language_code = infer_history_language_code(entry)
        if not language_code:
            continue

        if language_code not in language_counts:
            language_order.append(language_code)
            language_counts[language_code] = 0

        language_counts[language_code] += 1

    if language_counts:
        ranked_codes = sorted(
            language_order,
            key=lambda code: (-language_counts[code], language_order.index(code)),
        )
        return ranked_codes[0]

    return profile.languageCode if profile.languageCode in LANGUAGE_SEQUENCE_DEFINITIONS else ""


def get_completed_language_course_ids(profile: StudentProfile) -> list[str]:
    completed_ids = completed_course_ids(profile)
    language_code = active_language_code(profile)
    return [str(entry["id"]) for entry in get_language_sequence(language_code) if str(entry["id"]) in completed_ids]


def language_requirement_applies(profile: StudentProfile) -> bool:
    return profile.college == "Arts & Sciences"


def college_distribution_summary_label(profile: StudentProfile) -> str:
    if profile.college == "Engineering":
        return "engineering liberal studies tag"
    if profile.college == "CALS":
        return "CALS distribution code"
    return "A&S distribution code"


def course_distribution_codes_for_college(course: CourseRecord, profile: StudentProfile) -> set[str]:
    if profile.college == "Arts & Sciences":
        return set(course.distributionCodes)

    if profile.college == "Engineering":
        mapped: set[str] = set()
        engineering_map = {
            "ALC-AS": {"ALC"},
            "ETM-AS": {"ETM"},
            "GLC-AS": {"GLC"},
            "HST-AS": {"HST"},
            "SCD-AS": {"SCD"},
            "SSC-AS": {"SSC"},
        }
        for code in course.distributionCodes:
            mapped.update(engineering_map.get(code, set()))
        if re.match(r"^(SPAN|FREN|GERM|ITAL|JAPAN|KOREA|ARAB|CHIN|PORT)\b", course.code):
            mapped.add("FL")
        if re.search(r"\bFWS\b", course.title):
            mapped.add("CE")
        return mapped

    mapped: set[str] = set()
    cals_map = {
        "ALC-AS": {"LA-AG"},
        "BIO-AS": {"BSC-AG"},
        "ETM-AS": {"ETH-AG"},
        "GLC-AS": {"CA-AG"},
        "HST-AS": {"HA-AG"},
        "PHS-AS": {"PSC-AG"},
        "SCD-AS": {"D-AG"},
        "SSC-AS": {"SBA-AG"},
        "SDS-AS": {"DLS-AG"},
        "SMR-AS": {"DLG-AG"},
    }
    for code in course.distributionCodes:
        mapped.update(cals_map.get(code, set()))
    if re.match(r"^(SPAN|FREN|GERM|ITAL|JAPAN|KOREA|ARAB|CHIN|PORT)\b", course.code):
        mapped.add("FL-AG")
    if re.search(r"\bFWS\b", course.title):
        mapped.add("WRT-AG")
    return mapped


def completed_distribution_codes(profile: StudentProfile) -> set[str]:
    return {code for code in profile.completedDistributionCodes if code in ALL_DISTRIBUTION_CATEGORIES}


def history_completed_course_ids(profile: StudentProfile) -> set[str]:
    return {
        course_id
        for entry in profile.courseHistory
        if (course_id := resolved_history_course_id(entry)) is not None
    }


def completed_course_ids(profile: StudentProfile) -> set[str]:
    return set(profile.completedCourseIds) | history_completed_course_ids(profile)


def selected_prior_credit_policies(profile: StudentProfile) -> list[dict[str, int | str]]:
    return [
        PRIOR_CREDIT_POLICY_LIBRARY[policy_id]
        for policy_id in profile.priorCreditIds
        if policy_id in PRIOR_CREDIT_POLICY_LIBRARY
    ]


def prior_credit_total(profile: StudentProfile) -> int:
    return profile.otherApprovedCredits + sum(
        int(policy["credit_value"]) for policy in selected_prior_credit_policies(profile)
    )


def prior_credit_fws_offset(profile: StudentProfile) -> int:
    return sum(int(policy["fws_offset"]) for policy in selected_prior_credit_policies(profile))


def prior_credit_pe_offset(profile: StudentProfile) -> int:
    return sum(int(policy["pe_offset"]) for policy in selected_prior_credit_policies(profile))


def inferred_history_fws_completed(profile: StudentProfile) -> int:
    count = 0
    for entry in profile.courseHistory:
        course_id = resolved_history_course_id(entry)
        course = COURSE_CATALOG_BY_ID.get(course_id) if course_id else None
        haystack = f"{entry.label} {course.title if course else ''}".upper()
        if re.search(r"\bFWS\b", haystack):
            count += 1

    return min(2, count)


def inferred_history_pe_courses_completed(profile: StudentProfile) -> int:
    count = 0
    for entry in profile.courseHistory:
        course_id = resolved_history_course_id(entry)
        course = COURSE_CATALOG_BY_ID.get(course_id) if course_id else None
        if course_id and course_id.startswith("PE"):
            count += 1
            continue
        if course and course.code.upper().startswith("PE "):
            count += 1
            continue
        if re.match(r"^\s*PE\s*\d{4}\b", entry.label, re.IGNORECASE):
            count += 1

    return min(2, count)


def effective_fws_completed(profile: StudentProfile) -> int:
    return min(
        2,
        max(profile.fwsCompleted, inferred_history_fws_completed(profile))
        + prior_credit_fws_offset(profile),
    )


def effective_pe_courses_completed(profile: StudentProfile) -> int:
    return min(
        2,
        max(profile.peCoursesCompleted, inferred_history_pe_courses_completed(profile))
        + prior_credit_pe_offset(profile),
    )


def course_new_distribution_codes(course: CourseRecord, profile: StudentProfile) -> set[str]:
    college_codes = course_distribution_codes_for_college(course, profile)
    if not college_codes:
        return set()
    return college_codes - completed_distribution_codes(profile)


def course_language_code(course: CourseRecord) -> str | None:
    for language_code in LANGUAGE_CODES:
        if course.id.startswith(language_code) or course.code.startswith(f"{language_code} "):
            return language_code
    return None


def should_consider_course(
    course: CourseRecord,
    profile: StudentProfile,
    completed_ids: set[str] | None = None,
) -> bool:
    if completed_ids is None:
        completed_ids = completed_course_ids(profile)

    if "language" in course.requirementTags:
        active_code = active_language_code(profile)
        if not active_code:
            return False
        return course_language_code(course) == active_code

    if has_completed_non_core_overlap(course.id, completed_ids):
        return False

    return True


def language_requirement_complete(profile: StudentProfile) -> bool:
    language_code = active_language_code(profile)
    if not language_code:
        return False
    return any(int(course_id[-4:]) >= 2000 for course_id in get_completed_language_course_ids(profile))


def next_language_course_id(profile: StudentProfile) -> str | None:
    completed_language_ids = set(get_completed_language_course_ids(profile))
    for entry in get_language_sequence(active_language_code(profile)):
        if str(entry["id"]) not in completed_language_ids:
            return str(entry["id"])
    return None


def compute_unmet_requirements(profile: StudentProfile) -> set[str]:
    completed_ids = completed_course_ids(profile)
    unmet: set[str] = set()

    if profile.major == "Information Science":
        if not completed_with_equivalent(completed_ids, INFO_FOUNDATION_EQUIVALENTS):
            unmet.add("info_foundation")
        if "INFO2950" not in completed_ids:
            unmet.add("info_data_core")
        if not completed_with_equivalent(completed_ids, NETWORKS_EQUIVALENTS):
            unmet.add("networks")

    if not completed_with_equivalent(completed_ids, PROGRAMMING_EQUIVALENTS):
        unmet.add("programming")
    if not completed_with_equivalent(completed_ids, STATS_EQUIVALENTS):
        unmet.add("statistics")
    if not completed_with_equivalent(completed_ids, CALCULUS_EQUIVALENTS):
        unmet.add("calculus")
    if effective_fws_completed(profile) < 2:
        unmet.add("fws")
    if language_requirement_applies(profile) and active_language_code(profile) and not language_requirement_complete(profile):
        unmet.add("language")

    return unmet


def grade_points(grade: str) -> float | None:
    normalized = grade.strip().upper()
    return GRADE_POINTS.get(normalized)


def is_rigorous_history_course(entry: CourseHistoryEntry) -> bool:
    if not entry.courseId:
        return False

    course = COURSE_CATALOG_BY_ID.get(entry.courseId)
    if course is None:
        return False

    if course.communitySignal.difficultyLabel == "Challenging":
        return True

    technical_tags = {"programming", "statistics", "math", "technical", "analytics", "data"}
    technical_requirements = {"programming", "statistics", "calculus", "info_data_core"}
    return bool(technical_tags & set(course.tags)) or bool(
        technical_requirements & set(course.requirementTags)
    )


def recommend_credit_load(
    profile: StudentProfile,
    requested_credit_cap: int,
    detected_tags: set[str],
) -> tuple[int, str]:
    history_count = len(profile.courseHistory)
    grade_values = [
        points
        for entry in profile.courseHistory
        if (points := grade_points(entry.grade)) is not None
    ]
    rigorous_count = sum(1 for entry in profile.courseHistory if is_rigorous_history_course(entry))

    if not history_count:
        recommended = min(requested_credit_cap, 14)
        reason = (
            "No previous classes were logged, so SchedulerSync is staying conservative and targeting "
            f"about {recommended} credits."
        )
    else:
        if grade_values:
            average_grade = sum(grade_values) / len(grade_values)
            if average_grade >= 3.7:
                base = 16 if rigorous_count >= 2 else 15
            elif average_grade >= 3.3:
                base = 15
            elif average_grade >= 3.0:
                base = 14
            else:
                base = 13

            recommended = min(requested_credit_cap, base)
            reason = (
                f"Based on {history_count} previous classes and the optional grades you entered, "
                f"SchedulerSync is targeting about {recommended} credits."
            )
        else:
            base = 15 if history_count >= 5 or rigorous_count >= 2 else 14
            recommended = min(requested_credit_cap, base)
            reason = (
                f"Using {history_count} logged previous classes and no grade data, SchedulerSync is "
                f"targeting about {recommended} credits."
            )

    if "lighter_load" in detected_tags and recommended > 12:
        recommended -= 1
        reason += " Your lighter-load preference nudged that target down by one credit."

    return max(9, recommended), reason


def detect_preferences(profile: StudentProfile, message: str, history: list[ChatMessage], filled_course_ids: set[str]) -> PreferenceInsights:
    combined_user_text = " ".join([entry.content for entry in history if entry.role == "user"] + [message])
    normalized = normalize_text(combined_user_text)

    detected_tags = set(profile.preferenceTags)
    if "data" in normalize_text(profile.concentration):
        detected_tags.add("data")

    for tag, keywords in PREFERENCE_KEYWORDS.items():
        if any(re.search(rf"\b{re.escape(keyword)}\b", normalized) for keyword in keywords):
            detected_tags.add(tag)

    credit_cap = min(profile.maxCredits, extract_credit_cap(normalized, profile.maxCredits))
    if credit_cap <= 14:
        detected_tags.add("lighter_load")

    recommended_credit_load, credit_load_reason = recommend_credit_load(
        profile,
        max(9, credit_cap),
        detected_tags,
    )

    requested_needs: set[str] = set()
    if "finish_language" in detected_tags:
        requested_needs.add("language")
    if "second_fws" in detected_tags:
        requested_needs.add("fws")
    if "project" in detected_tags:
        requested_needs.add("project")

    dominant_track = "balanced"
    for candidate in ("data", "project", "finish_language", "second_fws"):
        if candidate in detected_tags:
            dominant_track = candidate
            break

    return PreferenceInsights(
        tags=detected_tags,
        credit_cap=max(9, credit_cap),
        recommended_credit_load=recommended_credit_load,
        credit_load_reason=credit_load_reason,
        dominant_track=dominant_track,
        requested_needs=requested_needs,
        unmet_requirements=compute_unmet_requirements(profile),
        filled_course_ids=filled_course_ids,
    )


def describe_fit(course: CourseRecord, profile: StudentProfile, preferences: PreferenceInsights) -> str:
    reasons: list[str] = []

    if course.id in profile.popularCourseIds:
        reasons.append("matches one of the popular Cornell classes you pinned")

    for requirement_tag in course.requirementTags:
        if requirement_tag in preferences.unmet_requirements:
            reasons.append(REQUIREMENT_DETAILS[requirement_tag])

    if profile.completedDistributionCodes:
        new_distribution_codes = sorted(course_new_distribution_codes(course, profile))
        if new_distribution_codes:
            reasons.append(
                f"adds a new {college_distribution_summary_label(profile)} without repeating what you already finished"
            )

    if profile.major in course.majorFit:
        reasons.append(f"keeps your {profile.major.lower()} plan moving")
    if "data" in preferences.tags and "data" in course.tags:
        reasons.append("fits the data science concentration story")
    if "project" in preferences.tags and "project" in course.tags:
        reasons.append("adds a project-based anchor")
    if "lighter_load" in preferences.tags and course.communitySignal.difficultyLabel == "Lighter":
        reasons.append("student chatter treats it as one of the more manageable options in the mix")
    if "avoid_mornings" in preferences.tags and not course_starts_before(course, "10:00"):
        reasons.append("stays clear of early starts")

    return reasons[0] if reasons else "keeps the semester flexible without losing degree momentum"


def collaboration_score(course: CourseRecord, partner: PartnerProfile | None) -> int:
    if partner is None:
        return 0

    score = 0
    if partner.major in course.majorFit:
        score += 2
    if any(tag in course.tags for tag in partner.preferenceTags):
        score += 2
    if "no_friday" in partner.preferenceTags and not course_has_day(course, "Fri"):
        score += 1
    if "compact" in partner.preferenceTags and len(unique_days(course)) <= 2:
        score += 1
    return score


def course_score(
    course: CourseRecord,
    profile: StudentProfile,
    preferences: PreferenceInsights,
    variant: dict[str, object],
    mode: PlanningMode,
    partner: PartnerProfile | None,
) -> int:
    score = 1
    completed_ids = completed_course_ids(profile)
    next_language_id = next_language_course_id(profile)

    if course.id in completed_ids:
        return -100
    if profile.term not in course.terms:
        return -100
    if not should_consider_course(course, profile):
        return -100
    if not prerequisites_satisfied(course, completed_ids):
        score -= 15
    if course_availability(course, preferences.filled_course_ids) == "full":
        score -= 20

    if profile.major in course.majorFit:
        score += 5

    if course.id in profile.popularCourseIds:
        score += 8

    score += 5 * len(set(course.requirementTags) & preferences.unmet_requirements)

    if course.id in variant["priority_courses"]:
        score += 6
    if next_language_id and course.id == next_language_id:
        score += 6
    score += 4 * len(set(course.requirementTags) & set(variant["priority_requirements"]))

    if "data" in preferences.tags and ("data" in course.tags or "statistics" in course.tags):
        score += 4
    if "finish_language" in preferences.tags and "language" in course.requirementTags:
        score += 5
    if "second_fws" in preferences.tags and "fws" in course.requirementTags:
        score += 4
    if "project" in preferences.tags and "project" in course.tags:
        score += 2
    if "avoid_mornings" in preferences.tags and course_starts_before(course, "10:00"):
        score -= 4
    if "no_friday" in preferences.tags and course_has_day(course, "Fri"):
        score -= 4
    if "compact" in preferences.tags and len(unique_days(course)) <= 2:
        score += 2
    if "compact" in preferences.tags and len(unique_days(course)) > 2:
        score -= 1
    if "lighter_load" in preferences.tags and course.credits == 4:
        score -= 1
    if "lighter_load" in preferences.tags and course.communitySignal.difficultyLabel == "Lighter":
        score += 2
    if "lighter_load" in preferences.tags and course.communitySignal.difficultyLabel == "Challenging":
        score -= 3
    if course_availability(course, preferences.filled_course_ids) == "nearly_full":
        score -= 1

    if profile.completedDistributionCodes and course.distributionCodes:
        new_distribution_codes = course_new_distribution_codes(course, profile)
        if new_distribution_codes:
            score += 3 if set(course.requirementTags) == {"distribution"} else 1
        else:
            score -= 5 if set(course.requirementTags) == {"distribution"} else 2

    if mode == "collaborative":
        score += collaboration_score(course, partner)

    return score


def option_target_credits(variant: dict[str, object], preferences: PreferenceInsights) -> int:
    return min(
        preferences.credit_cap,
        preferences.recommended_credit_load,
        int(variant["target_credits"]),
    )


def plan_course_payload(course: CourseRecord, preferences: PreferenceInsights, reason: str) -> PlannedCourse:
    return PlannedCourse(
        id=course.id,
        code=course.code,
        title=course.title,
        description=course.description,
        credits=course.credits,
        instructor=course.instructor,
        meetingPattern=course.meetingPattern,
        meetingSummary=format_meeting_summary(course.meetingPattern),
        tags=course.tags,
        distributionCodes=course.distributionCodes,
        communitySignal=course.communitySignal,
        availability=course_availability(course, preferences.filled_course_ids),
        availabilityLabel=availability_label(course, preferences.filled_course_ids),
        reason=reason,
    )


def missing_priority_requirements(selected: list[CourseRecord], variant: dict[str, object]) -> set[str]:
    covered: set[str] = set()
    for course in selected:
        covered.update(course.requirementTags)
    return set(variant["priority_requirements"]) - covered


def covered_distribution_codes(selected: list[CourseRecord], profile: StudentProfile) -> set[str]:
    covered = set(completed_distribution_codes(profile))
    for course in selected:
        covered.update(course.distributionCodes)
    return covered


def build_recommendations(
    profile: StudentProfile,
    preferences: PreferenceInsights,
    mode: PlanningMode,
    partner: PartnerProfile | None,
) -> list[CourseRecommendation]:
    completed_ids = completed_course_ids(profile)
    eligible_courses = [
        course
        for course in COURSE_CATALOG
        if profile.term in course.terms
        and course.id not in completed_ids
        and should_consider_course(course, profile, completed_ids)
    ]

    scored_courses: list[tuple[int, CourseRecommendation]] = []
    for course in eligible_courses:
        fit_score = course_score(course, profile, preferences, VARIANT_CONFIG[0], mode, partner)
        prereq_status = (
            "Ready now"
            if prerequisites_satisfied(course, completed_ids)
            else f"Needs {' or '.join(course.prerequisites)} first"
        )

        recommendation = CourseRecommendation(
            **plan_course_payload(course, preferences, describe_fit(course, profile, preferences)).model_dump(),
            fitScore=fit_score,
            prerequisiteStatus=prereq_status,
        )
        scored_courses.append((fit_score, recommendation))

    scored_courses.sort(key=lambda item: (item[0], item[1].credits), reverse=True)
    return [recommendation for _, recommendation in scored_courses[:6]]


def build_schedule_option(
    variant: dict[str, object],
    profile: StudentProfile,
    preferences: PreferenceInsights,
    mode: PlanningMode,
    partner: PartnerProfile | None,
    excluded_course_ids: set[str] | None = None,
) -> ScheduleOption:
    completed_ids = completed_course_ids(profile)
    excluded_course_ids = excluded_course_ids or set()
    eligible_courses = [
        course
        for course in COURSE_CATALOG
        if profile.term in course.terms
        and course.id not in completed_ids
        and course.id not in excluded_course_ids
        and prerequisites_satisfied(course, completed_ids)
        and course_availability(course, preferences.filled_course_ids) != "full"
        and should_consider_course(course, profile, completed_ids)
    ]

    ranked_courses = sorted(
        eligible_courses,
        key=lambda course: (
            course_score(course, profile, preferences, variant, mode, partner),
            course.credits,
        ),
        reverse=True,
    )

    selected: list[CourseRecord] = []
    total_credits = 0
    target_credits = option_target_credits(variant, preferences)
    minimum_score = 6 if variant["id"] == "launch-path" else 4
    ranked_by_id = {course.id: course for course in ranked_courses}

    for required_course_id in variant.get("required_courses", set()):
        course = ranked_by_id.get(str(required_course_id))
        if course is None:
            continue
        if total_credits + course.credits > preferences.credit_cap:
            continue
        if has_selected_non_core_overlap(course.id, selected):
            continue
        if any(courses_conflict(course, existing) for existing in selected):
            continue
        selected.append(course)
        total_credits += course.credits

    for course in ranked_courses:
        if course in selected:
            continue
        if total_credits + course.credits > preferences.credit_cap:
            continue
        if has_selected_non_core_overlap(course.id, selected):
            continue
        if any(courses_conflict(course, existing) for existing in selected):
            continue

        candidate_score = course_score(course, profile, preferences, variant, mode, partner)
        closes_gap = bool(set(course.requirementTags) & missing_priority_requirements(selected, variant))
        adds_new_distribution = bool(set(course.distributionCodes) - covered_distribution_codes(selected, profile))
        if (
            course.distributionCodes
            and not adds_new_distribution
            and set(course.requirementTags) == {"distribution"}
            and not closes_gap
            and total_credits >= 9
        ):
            continue
        if candidate_score < minimum_score and not closes_gap and total_credits >= 9:
            continue

        selected.append(course)
        total_credits += course.credits

        if total_credits >= target_credits and len(selected) >= 3 and not missing_priority_requirements(selected, variant):
            break

    if len(selected) < 3:
        for course in ranked_courses:
            if course in selected:
                continue
            if total_credits + course.credits > preferences.credit_cap:
                continue
            if has_selected_non_core_overlap(course.id, selected):
                continue
            if any(courses_conflict(course, existing) for existing in selected):
                continue
            selected.append(course)
            total_credits += course.credits
            if len(selected) >= 3:
                break

    summary_override = variant.get("summary_override")
    if isinstance(summary_override, str) and summary_override:
        summary = summary_override
    elif variant["id"] == "launch-path":
        summary = (
            "Pushes directly into the sophomore data-science unlock sequence: programming, INFO 2950, stats, and language completion."
            if language_requirement_applies(profile) and active_language_code(profile)
            else "Pushes directly into the sophomore data-science unlock sequence: programming, INFO 2950, and stats."
        )
    elif variant["id"] == "balance-path":
        summary = "Protects college-level writing and requirement cleanup while still keeping the technical plan credible."
    else:
        summary = "Builds math readiness now so later concentration choices stay open even if stats moves to spring."

    warnings: list[str] = []
    if total_credits < 12:
        warnings.append("This lands as a lighter load, which is workable but leaves less degree progress on the board.")
    if "no_friday" in preferences.tags and any(course_has_day(course, "Fri") for course in selected):
        warnings.append("A fully Friday-free draft would force a weaker degree-progress tradeoff right now.")
    if "avoid_mornings" in preferences.tags and any(course_starts_before(course, "10:00") for course in selected):
        warnings.append("One early block remains because the strongest prerequisite unlocks still sit in the morning.")

    missing_after = missing_priority_requirements(selected, variant)
    if missing_after:
        warnings.append(
            "This option still delays "
            + ", ".join(REQUIREMENT_LABELS[requirement] for requirement in sorted(missing_after))
            + "."
        )

    planned_courses = [
        plan_course_payload(course, preferences, describe_fit(course, profile, preferences))
        for course in selected
    ]

    return ScheduleOption(
        id=str(variant["id"]),
        title=str(variant["title"]),
        summary=summary,
        focusLabel=str(variant["focusLabel"]),
        totalCredits=total_credits,
        warnings=warnings,
        courses=planned_courses,
    )


def schedule_option_course_ids(option: ScheduleOption) -> frozenset[str]:
    return frozenset(course.id for course in option.courses)


def option_missing_priority_count(option: ScheduleOption, variant: dict[str, object]) -> int:
    covered: set[str] = set()
    for course in option.courses:
        covered.update(COURSE_CATALOG_BY_ID[course.id].requirementTags)
    return len(set(variant["priority_requirements"]) - covered)


def build_distinct_schedule_option(
    variant: dict[str, object],
    profile: StudentProfile,
    preferences: PreferenceInsights,
    mode: PlanningMode,
    partner: PartnerProfile | None,
    existing_signatures: set[frozenset[str]],
) -> ScheduleOption:
    base_option = build_schedule_option(variant, profile, preferences, mode, partner)
    base_signature = schedule_option_course_ids(base_option)
    if base_signature not in existing_signatures:
        return base_option

    required_course_ids = {str(course_id) for course_id in variant.get("required_courses", set())}
    priority_course_ids = {str(course_id) for course_id in variant.get("priority_courses", set())}
    ordered_exclusions = sorted(
        base_signature,
        key=lambda course_id: (
            course_id in required_course_ids,
            course_id in priority_course_ids,
            course_score(COURSE_CATALOG_BY_ID[course_id], profile, preferences, variant, mode, partner),
        ),
    )

    exclusion_sets: list[set[str]] = [{course_id} for course_id in ordered_exclusions]
    top_candidates = ordered_exclusions[:4]
    exclusion_sets.extend(set(group) for group in combinations(top_candidates, 2))
    if len(top_candidates) >= 3:
        exclusion_sets.extend(set(group) for group in combinations(top_candidates[:3], 3))

    best_option: ScheduleOption | None = None
    best_score: tuple[int, int, int, int, int] | None = None

    for excluded_ids in exclusion_sets:
        candidate = build_schedule_option(
            variant,
            profile,
            preferences,
            mode,
            partner,
            excluded_course_ids=excluded_ids,
        )
        candidate_signature = schedule_option_course_ids(candidate)
        if candidate_signature in existing_signatures or candidate_signature == base_signature:
            continue

        difference_count = len(candidate_signature.symmetric_difference(base_signature))
        missing_priority_penalty = option_missing_priority_count(candidate, variant)
        target_gap = abs(option_target_credits(variant, preferences) - candidate.totalCredits)
        score = (
            difference_count,
            -missing_priority_penalty,
            -len(candidate.warnings),
            -target_gap,
            candidate.totalCredits,
        )
        if best_score is None or score > best_score:
            best_option = candidate
            best_score = score

    return best_option or base_option


def build_popular_schedule_option(
    profile: StudentProfile,
    preferences: PreferenceInsights,
    mode: PlanningMode,
    partner: PartnerProfile | None,
    existing_options: list[ScheduleOption],
) -> ScheduleOption | None:
    completed_ids = completed_course_ids(profile)
    existing_course_sets = {schedule_option_course_ids(option) for option in existing_options}
    popular_courses = [
        course
        for course in COURSE_CATALOG
        if "popular" in course.categories
        and profile.term in course.terms
        and course.id not in AUTOMATIC_POPULAR_EXCLUDED_IDS
        and course.id not in completed_ids
        and prerequisites_satisfied(course, completed_ids)
        and course_availability(course, preferences.filled_course_ids) != "full"
        and should_consider_course(course, profile, completed_ids)
    ]
    if not popular_courses:
        return None

    priority_requirements = {"info_data_core", "programming"}
    if language_requirement_applies(profile):
        priority_requirements.add("language")
    if preferences.dominant_track == "data":
        priority_requirements.add("statistics")
    elif preferences.dominant_track == "second_fws":
        priority_requirements.add("fws")

    base_priority_courses = {"INFO2950", "CS1110"}
    if preferences.dominant_track == "data":
        base_priority_courses.add("STSCI2100")

    scoring_variant = {
        **POPULAR_VARIANT_BASE,
        "id": "popular-fit",
        "title": "Popular class fit",
        "priority_requirements": priority_requirements,
        "priority_courses": base_priority_courses,
    }

    candidate_options: list[tuple[int, int, int, int, ScheduleOption]] = []

    for course in popular_courses:
        candidate_variant = {
            **scoring_variant,
            "id": f"popular-{course.id.lower()}",
            "title": f"{course.code} fit",
            "priority_requirements": priority_requirements,
            "priority_courses": {*base_priority_courses, course.id},
            "required_courses": {course.id},
            "summary_override": (
                f"Keeps {course.code} {course.title} in the mix while still protecting the strongest remaining "
                "major and college requirements."
            ),
        }
        option = build_schedule_option(candidate_variant, profile, preferences, mode, partner)
        option_course_ids = schedule_option_course_ids(option)
        if course.id not in option_course_ids:
            continue
        if option_course_ids in existing_course_sets:
            continue

        candidate_score = course_score(
            course,
            profile,
            preferences,
            scoring_variant,
            mode,
            partner,
        )
        target_gap = abs(preferences.recommended_credit_load - option.totalCredits)
        candidate_options.append(
            (
                candidate_score,
                -len(option.warnings),
                -target_gap,
                option.totalCredits,
                option,
            )
        )

    if not candidate_options:
        return None

    candidate_options.sort(key=lambda item: item[:4], reverse=True)
    return candidate_options[0][-1]


def display_preference_labels(tags: set[str]) -> list[str]:
    return [PREFERENCE_LABELS[tag] for tag in PREFERENCE_LABELS if tag in tags][:5]


def build_requirement_signals(profile: StudentProfile, primary_option: ScheduleOption) -> list[RequirementSignal]:
    completed_ids = completed_course_ids(profile)
    planned_ids = {course.id for course in primary_option.courses}
    effective_fws_count = effective_fws_completed(profile)
    prior_fws_offset = prior_credit_fws_offset(profile)
    language_code = active_language_code(profile)
    next_language_id = next_language_course_id(profile)
    next_language_code = (
        next_language_id.replace(language_code, f"{language_code} ", 1)
        if next_language_id and language_code
        else None
    )
    language_name = (
        str(LANGUAGE_SEQUENCE_DEFINITIONS[language_code]["name"])
        if language_code in LANGUAGE_SEQUENCE_DEFINITIONS
        else None
    )
    signals: list[RequirementSignal] = []

    def requirement_status(requirement: str) -> RequirementStatus:
        if requirement == "info_foundation":
            if completed_with_equivalent(completed_ids, INFO_FOUNDATION_EQUIVALENTS):
                return "done"
            if planned_ids & INFO_FOUNDATION_EQUIVALENTS:
                return "next"
            return "later"
        if requirement == "networks":
            if completed_with_equivalent(completed_ids, NETWORKS_EQUIVALENTS):
                return "done"
            if planned_ids & NETWORKS_EQUIVALENTS:
                return "next"
            return "later"
        if requirement == "programming":
            if completed_with_equivalent(completed_ids, PROGRAMMING_EQUIVALENTS):
                return "done"
            if planned_ids & PROGRAMMING_EQUIVALENTS:
                return "next"
            return "later"
        if requirement == "statistics":
            if completed_with_equivalent(completed_ids, STATS_EQUIVALENTS):
                return "done"
            if planned_ids & STATS_EQUIVALENTS:
                return "next"
            return "later"
        if requirement == "calculus":
            if completed_with_equivalent(completed_ids, CALCULUS_EQUIVALENTS):
                return "done"
            if planned_ids & CALCULUS_EQUIVALENTS:
                return "next"
            return "later"
        if requirement == "info_data_core":
            if "INFO2950" in completed_ids:
                return "done"
            if "INFO2950" in planned_ids:
                return "next"
            return "later"
        if requirement == "fws":
            if effective_fws_count >= 2:
                return "done"
            if "ENGL1167" in planned_ids:
                return "next"
            return "later"
        if requirement == "language":
            if language_requirement_complete(profile):
                return "done"
            if next_language_id and next_language_id in planned_ids:
                return "next"
            return "later"
        return "later"

    tracked_requirements = [
        "info_data_core",
        "programming",
        "statistics",
        "calculus",
        "fws",
        "info_foundation",
        "networks",
    ]
    if language_requirement_applies(profile):
        tracked_requirements.insert(4, "language")

    for requirement in tracked_requirements:
        requirement_label = (
            "Written expression"
            if requirement == "fws" and profile.college == "CALS"
            else REQUIREMENT_LABELS[requirement]
        )
        requirement_detail = (
            f"Next {language_name} step is {next_language_code}."
            if requirement == "language" and not language_requirement_complete(profile) and next_language_code
            else "No active language sequence has been inferred from your logged courses yet."
            if requirement == "language" and not language_code
            else "Writing is already treated as complete after applying your approved AP or transfer credit."
            if requirement == "fws"
            and effective_fws_count >= 2
            and prior_fws_offset
            and max(profile.fwsCompleted, inferred_history_fws_completed(profile)) < 2
            else (
                "Approved writing credit already covers one seminar, so ENGL 1167 would finish the remaining FWS slot."
                if requirement == "fws"
                and "ENGL1167" in planned_ids
                and prior_fws_offset
                else "CALS uses your FWS-style writing history as the clearest early signal for written-expression momentum."
                if requirement == "fws" and profile.college == "CALS"
                else REQUIREMENT_DETAILS[requirement]
            )
        )
        signals.append(
            RequirementSignal(
                id=requirement,
                label=requirement_label,
                status=requirement_status(requirement),
                detail=requirement_detail,
            )
        )

    return signals


def day_has_lunch_window(option: ScheduleOption, window_text: str) -> list[Day]:
    start_window, end_window = parse_window(window_text)
    lunch_days: list[Day] = []
    for day in ("Mon", "Tue", "Wed", "Thu", "Fri"):
        overlaps = False
        for course in option.courses:
            for meeting in course.meetingPattern:
                if meeting.day != day:
                    continue
                if to_minutes(meeting.start) < end_window and start_window < to_minutes(meeting.end):
                    overlaps = True
                    break
            if overlaps:
                break
        if not overlaps:
            lunch_days.append(day)  # type: ignore[arg-type]
    return lunch_days


def build_collaboration_highlights(
    mode: PlanningMode,
    partner: PartnerProfile | None,
    primary_option: ScheduleOption,
) -> list[str]:
    if mode != "collaborative" or partner is None:
        return []

    highlights: list[str] = []
    open_lunch_days = day_has_lunch_window(primary_option, partner.lunchWindow)
    if len(open_lunch_days) >= 2:
        highlights.append(
            f"Leaves {', '.join(open_lunch_days[:3])} open for a shared lunch window with {partner.name}."
        )
    if "no_friday" in partner.preferenceTags and all(
        not any(meeting.day == "Fri" for meeting in course.meetingPattern)
        for course in primary_option.courses
    ):
        highlights.append(f"Keeps Friday open, which matches {partner.name}'s preferred rhythm.")
    if any(partner.major in course.tags or any(tag in course.tags for tag in partner.preferenceTags) for course in primary_option.courses):
        highlights.append(f"Includes at least one course direction that overlaps {partner.name}'s interests.")
    if len(highlights) < 2:
        highlights.append(
            f"Still readable as a joint planning draft because the week stays compact enough to compare around {partner.name}'s schedule."
        )
    return highlights[:3]


def build_validation_checks(options: list[ScheduleOption], profile: StudentProfile) -> list[ValidationCheck]:
    course_index = {
        course.id: course
        for course in COURSE_CATALOG
    }

    def no_conflicts(option: ScheduleOption) -> bool:
        raw_courses = [course_index[course.id] for course in option.courses]
        for index, course in enumerate(raw_courses):
            for other in raw_courses[index + 1 :]:
                if courses_conflict(course, other):
                    return False
        return True

    return [
        ValidationCheck(
            id="prerequisites",
            label="Prerequisites",
            passed=all(
                prerequisites_satisfied(course_index[course.id], completed_course_ids(profile))
                for option in options
                for course in option.courses
            ),
            detail="Every shown course is either already unlocked or filtered out before ranking.",
        ),
        ValidationCheck(
            id="conflicts",
            label="No time conflicts",
            passed=all(no_conflicts(option) for option in options),
            detail="Each schedule option is checked for overlapping meetings before it reaches the UI.",
        ),
        ValidationCheck(
            id="credits",
            label="Credit cap",
            passed=all(option.totalCredits <= profile.maxCredits for option in options),
            detail=f"All options stay at or below your current {profile.maxCredits}-credit cap.",
        ),
        ValidationCheck(
            id="offering",
            label="This term",
            passed=all(
                profile.term in course_index[course.id].terms
                for option in options
                for course in option.courses
            ),
            detail="Courses not offered this term are filtered out before schedule generation.",
        ),
    ]


def build_confidence(options: list[ScheduleOption], advisor_fallback: str | None) -> tuple[str, str]:
    if advisor_fallback:
        return (
            "Low confidence",
            "A key requirement path is blocked or the remaining options leave too many important tradeoffs unresolved.",
        )

    warning_count = sum(len(option.warnings) for option in options)
    if warning_count <= 2:
        return ("High confidence", "The planner found clean options with only minor tradeoffs.")
    return ("Medium confidence", "The planner found workable options, but at least one important tradeoff is still visible.")


def build_advisor_fallback(
    options: list[ScheduleOption],
    preferences: PreferenceInsights,
    filled_course_ids: set[str],
) -> str | None:
    primary_option = options[0]
    planned_requirement_tags = {tag for course in primary_option.courses for tag in course.tags}
    missing_core_unlocks: list[str] = []

    if "info_data_core" in preferences.unmet_requirements and "INFO 2950" not in " ".join(course.code for course in primary_option.courses):
        missing_core_unlocks.append("INFO 2950")
    if "programming" in preferences.unmet_requirements and not any(course.id == "CS1110" for course in primary_option.courses):
        missing_core_unlocks.append("intro programming")

    if {"CS1110", "INFO2950"} & filled_course_ids and missing_core_unlocks:
        return (
            "A key sophomore unlock is unavailable in this demo scenario. This is a good place to ask an advisor "
            "about alternate sections, waitlists, or whether to swap calculus/statistics order."
        )
    if primary_option.totalCredits < 12:
        return "The remaining conflict-free choices are light enough that an advisor check-in would be smart before locking the semester."
    if not planned_requirement_tags and sum(option.totalCredits for option in options) < 36:
        return "The current recommendation set is thin. An advisor could help verify whether you should prioritize a different requirement next."
    return None


def build_agent_message(
    profile: StudentProfile,
    preferences: PreferenceInsights,
    primary_option: ScheduleOption,
    mode: PlanningMode,
    partner: PartnerProfile | None,
    option_count: int,
) -> tuple[str, str]:
    anchor_courses = ", ".join(course.code for course in primary_option.courses[:4])
    priority_text = ", ".join(display_preference_labels(preferences.tags)) or "balanced progress"
    headline = f"{primary_option.title} is the best first draft for {profile.term}."

    collaboration_note = ""
    if mode == "collaborative" and partner is not None:
        collaboration_note = f" I also weighted the schedule against {partner.name}'s shared-rhythm goals."

    path_label = "path" if option_count == 1 else "paths"
    message = (
        f"I drafted {option_count} {profile.term} {path_label} for a {profile.classYear.lower()} {profile.major.lower()} student "
        f"capped at {preferences.credit_cap} credits. Based on your request for {priority_text}, and using your "
        f"previous-course history to target about {preferences.recommended_credit_load} credits, the safest starting "
        f"point is {primary_option.title.lower()} anchored by {anchor_courses}.{collaboration_note}"
    )

    return headline, message


def build_summary_bullets(
    profile: StudentProfile,
    preferences: PreferenceInsights,
    recommendations: list[CourseRecommendation],
    filled_course_ids: set[str],
    schedule_options: list[ScheduleOption],
) -> list[str]:
    highlights = ", ".join(course.code for course in recommendations[:4]) or "No matching courses"
    detected = ", ".join(display_preference_labels(preferences.tags)) or "balanced progress"
    approved_credit_total = prior_credit_total(profile)
    fws_offset = prior_credit_fws_offset(profile)
    pe_offset = prior_credit_pe_offset(profile)
    popular_codes = [
        next((course.code for course in COURSE_CATALOG if course.id == course_id), course_id)
        for course_id in profile.popularCourseIds
    ]
    bullets = [
        f"{profile.term} plan for {profile.college} {profile.major} at {preferences.credit_cap} credits or below",
        f"Detected priorities: {detected}",
        f"Strongest ready-now anchors from the seeded catalog: {highlights}",
        f"History-based load target: about {preferences.recommended_credit_load} credits",
    ]
    if popular_codes:
        bullets.append(
            "Pinned popular classes being considered: " + ", ".join(sorted(popular_codes))
        )
    if profile.courseHistory:
        bullets.append(
            f"Previous classes logged for load guidance: {len(profile.courseHistory)}"
        )
    if approved_credit_total or fws_offset or pe_offset:
        bullets.append(
            "Approved prior credit being tracked: "
            + f"{approved_credit_total} total credits, {fws_offset} writing offset, {pe_offset} PE offset"
        )
    if profile.completedDistributionCodes:
        bullets.append(
            f"Completed {college_distribution_summary_label(profile)}s being avoided when possible: "
            + ", ".join(sorted(completed_distribution_codes(profile)))
        )
    automatic_popular_option = next(
        (option for option in schedule_options if str(option.id).startswith("popular-")),
        None,
    )
    if automatic_popular_option is not None:
        bullets.append(
            f"Automatic popular-class fit added to the draft set: {automatic_popular_option.title}"
        )
    if filled_course_ids:
        bullets.append(f"Replan constraint active: {', '.join(sorted(filled_course_ids))} marked full in the demo.")
    return bullets


def hydrate_partner(partner: PartnerProfile | None) -> PartnerProfile | None:
    if partner is None:
        return None
    preset = PARTNER_PRESETS.get(partner.id)
    normalized_name = partner.name.strip() or (preset.name if preset else "Partner")
    course_history = list(partner.courseHistory)
    completed_ids = (
        list(
            dict.fromkeys(
                course_id
                for entry in course_history
                if (course_id := resolved_history_course_id(entry)) is not None
            )
        )
        if course_history
        else partner.completedCourseIds
    )
    completed_distribution_codes = list(dict.fromkeys(partner.completedDistributionCodes))

    if preset is None:
        return PartnerProfile(
            id=partner.id,
            name=normalized_name,
            major=COLLABORATION_MAJOR,
            courseHistory=course_history,
            completedCourseIds=completed_ids,
            completedDistributionCodes=completed_distribution_codes,
            fwsCompleted=partner.fwsCompleted,
            peCoursesCompleted=partner.peCoursesCompleted,
            languageCode=partner.languageCode,
            preferenceTags=partner.preferenceTags,
            lunchWindow=partner.lunchWindow,
            collaborationGoals=partner.collaborationGoals,
        )

    return PartnerProfile(
        **{
            **preset.model_dump(),
            "name": normalized_name,
            "major": COLLABORATION_MAJOR,
            "courseHistory": course_history,
            "completedCourseIds": completed_ids,
            "completedDistributionCodes": completed_distribution_codes,
            "fwsCompleted": partner.fwsCompleted,
            "peCoursesCompleted": partner.peCoursesCompleted,
            "languageCode": partner.languageCode,
        }
    )


def build_plan(payload: PlanningRequest) -> PlanningResponse:
    message = payload.message.strip()
    if not message:
        raise HTTPException(status_code=422, detail="A semester brief is required.")

    profile = payload.profile
    if not profile.courseHistory:
        raise HTTPException(
            status_code=422,
            detail="Add your previous Cornell classes before asking SchedulerSync for a draft plan.",
        )
    partner = hydrate_partner(payload.partnerProfile)
    filled_course_ids = set(payload.filledCourseIds)
    preferences = detect_preferences(profile, message, payload.history, filled_course_ids)
    recommendations = build_recommendations(profile, preferences, payload.mode, partner)
    schedule_options: list[ScheduleOption] = []
    existing_signatures: set[frozenset[str]] = set()
    for variant in VARIANT_CONFIG:
        option = build_distinct_schedule_option(
            variant,
            profile,
            preferences,
            payload.mode,
            partner,
            existing_signatures,
        )
        schedule_options.append(option)
        existing_signatures.add(schedule_option_course_ids(option))
    popular_schedule_option = build_popular_schedule_option(
        profile,
        preferences,
        payload.mode,
        partner,
        schedule_options,
    )
    if popular_schedule_option is not None:
        schedule_options.append(popular_schedule_option)
    advisor_fallback = build_advisor_fallback(schedule_options, preferences, filled_course_ids)
    confidence_label, confidence_reason = build_confidence(schedule_options, advisor_fallback)
    planner_headline, agent_message = build_agent_message(
        profile,
        preferences,
        schedule_options[0],
        payload.mode,
        partner,
        len(schedule_options),
    )
    transcript = [
        *payload.history,
        ChatMessage(role="user", content=message),
        ChatMessage(role="assistant", content=agent_message),
    ]

    return PlanningResponse(
        transcript=transcript,
        agentMessage=agent_message,
        plannerHeadline=planner_headline,
        summaryBullets=build_summary_bullets(
            profile,
            preferences,
            recommendations,
            filled_course_ids,
            schedule_options,
        ),
        detectedPreferences=display_preference_labels(preferences.tags),
        requirementSignals=build_requirement_signals(profile, schedule_options[0]),
        validationChecks=build_validation_checks(schedule_options, profile),
        collaborationHighlights=build_collaboration_highlights(payload.mode, partner, schedule_options[0]),
        recommendations=recommendations,
        scheduleOptions=schedule_options,
        selectedOptionId=schedule_options[0].id,
        confidenceLabel=confidence_label,
        confidenceReason=confidence_reason,
        recommendedCreditLoad=preferences.recommended_credit_load,
        creditLoadRationale=preferences.credit_load_reason,
        advisorFallback=advisor_fallback,
        sampleDataNote=SAMPLE_DATA_NOTE,
        requestEcho=message,
    )


@app.get("/api/health")
def healthcheck() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/transcript/import", response_model=TranscriptImportResponse)
def import_transcript(payload: TranscriptImportRequest) -> TranscriptImportResponse:
    return extract_transcript_text(payload)


@app.post("/api/plan", response_model=PlanningResponse)
def plan_schedule(payload: PlanningRequest) -> PlanningResponse:
    return build_plan(payload)
