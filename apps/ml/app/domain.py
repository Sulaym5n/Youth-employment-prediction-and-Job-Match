"""Enumerations shared with the NestJS backend (must stay in sync with Prisma enums)."""

REGIONS = ["BANJUL", "KANIFING", "BRIKAMA", "MANSAKONKO", "KEREWAN", "KUNTAUR", "JANJANBUREH", "BASSE"]

# Ordered lowest -> highest.
EDUCATION_LEVELS = [
    "NONE",
    "NON_FORMAL",
    "MADRASSA",
    "PRIMARY",
    "LOWER_SECONDARY",
    "UPPER_SECONDARY",
    "VOCATIONAL",
    "DIPLOMA",
    "HIGHER_DIPLOMA",
    "BACHELORS",
    "MASTERS",
    "DOCTORATE",
]
EDUCATION_RANK = {lvl: i for i, lvl in enumerate(EDUCATION_LEVELS)}

EMPLOYMENT_STATUSES = ["EMPLOYED", "UNEMPLOYED", "NOT_IN_LABOUR_FORCE"]

# Greater Banjul Area: commuting between these LGAs is common.
GREATER_BANJUL = {"BANJUL", "KANIFING", "BRIKAMA"}
