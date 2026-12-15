# Single source of truth for the yearbook entry fields.
# key = column header in the sheet = JSON key on the site.
PROGRAMS = ["B.Tech", "Dual Degree", "M.Tech", "M.Sc", "Ph.D"]

BRANCHES = [
    "Computer Science and Engineering",
    "Electronics and Communication Engineering",
    "Electrical Engineering",
    "Civil Engineering",
    "Mechanical Engineering",
    "Metallurgical and Materials Engineering",
    "Infrastructure",
    "Thermal Science and Engineering",
    "Robotics and AI",
    "Other (write in Branch Other)",
]

# (key, label, required, rule)
CORE = [
    ("roll", "Roll number", True, "Format 22CS01013 (2 digits, 2 letters, 5 digits). Unique ID, used for photo filename."),
    ("name", "Full name (as you want it printed)", True, "Max 40 chars. Printed in CAPS on the card."),
    ("nickname", "Nickname", False, "Max 20 chars. Shown in quotes under the name."),
    ("email", "Institute email", True, "@iitbbs.ac.in. Never published, only for follow-ups."),
    ("program", "Program", True, "Dropdown: " + ", ".join(PROGRAMS)),
    ("branch", "Branch", True, "Dropdown (full official name, no abbreviations)."),
    ("branch_other", "Branch (if Other)", False, "Only when Branch = Other."),
    ("photo", "Photo", True, "Upload JPG/PNG, portrait, min 1000px tall, solo or you clearly centred. Saved as photos/<roll>.jpg"),
]

# The 8 questions already used in the printed yearbook, same wording.
QUESTIONS = [
    ("precious_memory", "Most Precious Memory of College Life"),
    ("life_lesson", "One of the life lessons you learned in the Institute"),
    ("will_miss", "What will you miss the most about your college life?"),
    ("best_about_batch", "What's the best thing about your batch?"),
    ("funny_moment", "Any funny or weird moments you experienced in college life?"),
    ("personality_change", "What personality change did you observe in yourself before and after college?"),
    ("partners_in_crime", "Comrade section of shelf - Chapter: Partners in crime"),
    ("confession", "Any Confession"),
]
QUESTION_RULE = "Optional. Answer at least 4 of 8. Max 60 words each (Partners in crime: comma-separated names)."

CONSENT = ("consent", "I'm okay with my entry and photo being published on the public yearbook website", True, "Must be Yes, else the entry is skipped.")

TESTIMONIAL = [
    ("to_roll", "Roll number of the friend you're writing for", True, "Must match a roll in Students."),
    ("from_name", "Your name", True, "Shown as the signature."),
    ("from_roll", "Your roll number", True, "Used to stop spam/duplicates."),
    ("text", "Your testimonial", True, "Max 80 words. Keep it printable."),
]
