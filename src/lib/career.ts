// The Career Survey (Job Fair): the recruitment variant. Its respondents are
// candidates. The interest and contact keys match the Financial Wellness Survey,
// and the "what matters most" ranking is kept as `ranked`, so the Loggers show
// candidates the same way they show other leads.

export type CareerAnswers = {
  status: string;        // Q1
  statusOther: string;
  ranked: string[];      // Q2, up to 3 in order
  time: string;          // Q3
  education: string;     // Q4
  considered: string;    // Q5
  interest: string;      // Q6
  contactBy: string[];   // Q7, several
  contactWhen: string;
};

export type CareerQuestion = {
  no: number;
  key: "status" | "ranked" | "time" | "education" | "considered" | "interest" | "contactBy";
  text: string;
  hint?: string;
  options: string[];
  multi?: boolean;
  rank?: boolean;
  other?: boolean;
};

export const emptyCareerAnswers = (): CareerAnswers => ({
  status: "", statusOther: "", ranked: [], time: "", education: "", considered: "", interest: "", contactBy: [], contactWhen: "",
});

export const VALUES = [
  "Income I can grow",
  "A flexible schedule",
  "Helping people",
  "Training and mentoring",
  "Growth into leadership",
  "Stability and benefits",
  "Running my own business",
  "Travel and recognition",
];

export const FULL_TIME = "Full-time";
export const PART_TIME = "Part-time, alongside my work or studies";
export const INTERESTED = "Yes, I’m interested.";
export const EXPERIENCED = "I’ve worked in insurance or finance before.";
export const CURIOUS = "I’m curious, but I don’t know much about it.";

export const CAREER_PART1: CareerQuestion[] = [
  { no: 1, key: "status", text: "Which best describes you right now?",
    options: ["A student graduating this school year", "A student", "Employed full-time", "Employed part-time or freelance",
      "Self-employed or a business owner", "Looking for work"], other: true },
  { no: 2, key: "ranked", text: "What matters most to you in your next career?",
    hint: "Tap up to three, most important first.", options: VALUES, rank: true },
  { no: 3, key: "time", text: "How much time could you give a new career?",
    options: [FULL_TIME, PART_TIME, "Not sure yet"] },
  { no: 4, key: "education", text: "What is the highest level of education you have completed?",
    options: ["High school", "Some college", "College graduate", "Postgraduate"] },
  { no: 5, key: "considered", text: "Have you ever considered a career as a financial advisor?",
    options: [INTERESTED, CURIOUS, EXPERIENCED, "Not really"] },
];

export const CAREER_PART2: CareerQuestion[] = [
  { no: 6, key: "interest", text: "Would you like to attend a free career talk to learn more?",
    options: ["Yes", "Maybe, send me the details first.", "Not at this time."] },
  { no: 7, key: "contactBy", text: "If you selected Yes or Maybe, how would you prefer to be contacted?", hint: "Choose all that apply.",
    options: ["Mobile call", "Text message", "Messenger or another social media platform", "In person"], multi: true },
];

export const wantsTalk = (a: CareerAnswers) => a.interest === "Yes" || a.interest.startsWith("Maybe");
