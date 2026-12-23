import type { SlideSpec } from "@/lib/deck/spec";
import { cards, close, cols, cover, gallery, graph, grid, left, line, quote, right, section, stats, steps, versus } from "./helpers";

export const CATEGORIES = ["Business", "Startup", "Marketing", "Education", "Technology", "Creative", "Lifestyle"] as const;
export type Category = (typeof CATEGORIES)[number];

export interface Template {
  id: string;
  name: string;
  category: Category;
  description: string;
  /** Who it suits. */
  bestFor: string;
  /** First theme is the default. The others are offered beside it. */
  themes: [string, ...string[]];
  words: string;
  featured?: boolean;
  slides: SlideSpec[];
}

const Q = ["Q1", "Q2", "Q3", "Q4"];

export const TEMPLATES: Template[] = [
  {
    id: "investor-pitch", name: "Investor Pitch Deck", category: "Startup", featured: true, themes: ["Pitch Deck", "Cloud White", "Aurora Night", "Boardroom Navy"],
    description: "The classic fundraising story, from the problem to the ask, in ten focused slides.", bestFor: "Founders raising a seed or growth round", words: "fundraising venture vc seed series",
    slides: [
      cover("Your company in one bold line", "Investor presentation", "rocket"),
      left("Teams lose hours to scattered tools", "network", ["Work is spread across too many apps", "Decisions get lost in long threads", "New people take weeks to catch up"]),
      cards("One place where work moves forward", ["Capture", "Every request lands in a single, shared inbox.", "layers"], ["Decide", "Clear owners and deadlines from the first minute.", "target"], ["Deliver", "Progress is visible to everyone, without a meeting.", "rocket"]),
      steps("How the product works", ["Connect", "Link the tools your team already uses."], ["Organise", "Requests are sorted by goal and urgency."], ["Act", "Owners see exactly what comes next."], ["Learn", "Reports show what to improve."]),
      stats("A large market that is growing", ["$24B", "Total market", "All companies that could use this kind of software."], ["$6B", "Reachable market", "Regions and sizes we can serve today."], ["$180M", "First target", "The customers we focus on for three years."]),
      graph("Revenue is climbing every quarter", "column", Q, { Revenue: [120, 210, 340, 520] }, "Growth comes from referrals and from existing customers adding more teams."),
      versus("Why we win", ["Other options", "Built for one department", "Months of setup", "Priced per feature"], ["Our approach", "Works across the company", "Live within a day", "One simple price"]),
      line("Where we go next", ["Now", "Core product", "Used daily by early customers."], ["6 months", "Integrations", "Connect to the ten most requested tools."], ["12 months", "New regions", "Local teams and languages."], ["24 months", "Platform", "Partners build on top of us."]),
      cards("The team behind it", ["Founder and CEO", "Led product at two software companies.", "users"], ["Founder and CTO", "Built systems used by large teams.", "cpu"], ["Head of Growth", "Took a product from first sale to scale.", "trending-up"]),
      close("We are raising to grow faster", "hello@yourcompany.com"),
    ],
  },
  {
    id: "business-review", name: "Quarterly Business Review", category: "Business", featured: true, themes: ["Annual Report", "Porcelain", "Capital Slate", "Glacier"],
    description: "Results, lessons and next steps for the quarter, ready for the leadership table.", bestFor: "Department heads and account managers", words: "qbr report results performance",
    slides: [
      cover("Quarterly business review", "Results, lessons and priorities", "bars"),
      stats("The quarter at a glance", ["+18%", "Revenue growth", "Compared with the same quarter last year."], ["94%", "Customers kept", "The strongest result in two years."], ["42", "New accounts", "Ahead of the target of 35."]),
      graph("Revenue against plan", "column", ["Jan", "Feb", "Mar"], { Plan: [100, 110, 120], Actual: [104, 118, 141] }, "March closed well above plan after two early renewals."),
      cols("What worked and what did not", ["What worked", "Faster replies to new leads and a simpler contract shortened the sales cycle."], ["What did not", "Two product launches slipped, which pushed some deals into the next quarter."]),
      grid("Priorities for next quarter", ["Priority", "Owner", "Due", "Measure"], ["Launch the new plan", "Product", "Week 4", "200 upgrades"], ["Improve onboarding", "Support", "Week 6", "Under 3 days"], ["Open a second region", "Sales", "Week 10", "10 accounts"]),
      cards("Risks we are watching", ["Hiring", "Two key roles are still open.", "users"], ["Costs", "Supplier prices may rise.", "coins"], ["Timing", "Launch depends on one partner.", "clock"]),
      close("Questions and decisions", "Three approvals needed today"),
    ],
  },
  {
    id: "project-proposal", name: "Project Proposal", category: "Business", themes: ["Consultant", "Trust", "Fine Line", "Graphite"],
    description: "Win approval with a clear need, plan, budget and timeline.", bestFor: "Consultants, agencies and project managers", words: "plan budget client scope",
    slides: [
      cover("Project proposal", "Prepared for your client", "arches"),
      right("The need", "peaks", "The current process relies on manual work and separate files. It is slow, hard to check and difficult to scale as demand grows."),
      cards("What we propose", ["Simplify", "Replace five steps with one guided flow.", "sparkles"], ["Automate", "Remove repeated data entry.", "zap"], ["Measure", "See progress in one live report.", "bar-chart"]),
      steps("Our approach", ["Discover", "Interviews and a review of today's process."], ["Design", "A tested prototype, agreed with your team."], ["Build", "Short cycles with a demo every two weeks."], ["Launch", "Training, handover and support."]),
      line("Timeline", ["Week 1-2", "Discovery", "Goals and scope agreed."], ["Week 3-5", "Design", "Prototype approved."], ["Week 6-10", "Build", "Main features ready."], ["Week 11-12", "Launch", "Live with full support."]),
      grid("Budget", ["Phase", "What you get", "Cost"], ["Discovery", "Findings and roadmap", "$8,000"], ["Design", "Tested prototype", "$14,000"], ["Build", "Working product", "$36,000"], ["Launch", "Training and support", "$6,000"]),
      versus("Doing nothing or acting now", ["If nothing changes", "Costs rise with volume", "Errors stay hidden", "Staff time is lost"], ["With this project", "Costs stay level", "Problems are visible", "People focus on customers"]),
      close("Ready to begin", "Approve the scope to start next week"),
    ],
  },
  {
    id: "company-profile", name: "Company Profile", category: "Business", themes: ["Boardroom Navy", "Emerald Boardroom", "Trust", "Porcelain"],
    description: "Introduce who you are, what you do and why clients trust you.", bestFor: "Sales teams and partnerships", words: "about us corporate introduction credentials",
    slides: [
      cover("About our company", "Who we are and how we help", "city"),
      right("Our story", "peaks", "We began with one simple idea: good service should be easy to find. Today our team helps organisations of every size work better."),
      cards("What we do", ["Advise", "Practical guidance from experienced people.", "compass"], ["Build", "Solutions shaped around your needs.", "wrench"], ["Support", "Help that stays after the launch.", "handshake"], ["Train", "Skills your team keeps.", "graduation"]),
      stats("In numbers", ["15", "Years in business", "Through good times and hard ones."], ["240", "Clients served", "From small firms to large groups."], ["9", "Offices", "Close to the people we serve."]),
      line("How we grew", ["2010", "Founded", "Three people and one client."], ["2015", "Expanded", "First office abroad."], ["2020", "Digital", "New online services."], ["Today", "Trusted partner", "Long relationships in nine cities."]),
      quote("They understood our business from the first meeting and delivered exactly what they promised.", "A long-standing client"),
      close("Let us talk", "www.yourcompany.com"),
    ],
  },
  {
    id: "strategy-plan", name: "Strategy Plan", category: "Business", themes: ["Capital Slate", "Consultant", "Obsidian Gold", "Swiss Press"],
    description: "Turn ambition into a focused plan with goals, choices and measures.", bestFor: "Leadership teams and planning days", words: "goals okr vision swot annual planning",
    slides: [
      cover("Three-year strategy", "Where we will play and how we will win", "peaks"),
      quote("A plan is only as strong as the things it is willing to leave out.", "Our starting point"),
      { layout: "cards", title: "Where we stand today", items: [{ title: "Strengths", bullets: ["Loyal customers", "Skilled team"], icon: "award" }, { title: "Weaknesses", bullets: ["Slow delivery", "Old systems"], icon: "flag" }, { title: "Opportunities", bullets: ["New regions", "Online sales"], icon: "trending-up" }, { title: "Threats", bullets: ["New rivals", "Rising costs"], icon: "shield" }] },
      cards("Four choices that matter", ["Focus", "Serve fewer segments, better.", "target"], ["Speed", "Cut delivery time by half.", "zap"], ["People", "Grow leaders from within.", "users"], ["Digital", "Move every service online.", "smartphone"]),
      line("Three horizons", ["Year 1", "Fix the basics", "Systems, costs and service."], ["Year 2", "Grow", "New regions and products."], ["Year 3", "Lead", "Set the standard in our field."]),
      grid("How we will measure it", ["Goal", "Today", "Year 1", "Year 3"], ["Customer score", "71", "78", "88"], ["Delivery days", "12", "8", "5"], ["Online sales", "18%", "30%", "55%"]),
      close("What we need from you", "One owner for each choice by Friday"),
    ],
  },
  {
    id: "annual-report", name: "Annual Report", category: "Business", themes: ["Black Tie", "Annual Report", "Midnight Pearl", "Ivory Editorial"],
    description: "A polished yearly summary for boards, investors and partners.", bestFor: "Finance and communications teams", words: "year review board finance shareholders",
    slides: [
      cover("Annual report", "A year of steady progress", "arches"),
      right("A message from the chair", "hills", "This year tested our patience and rewarded our focus. We invested in people, served more customers and kept our promises."),
      stats("Highlights", ["$48M", "Revenue", "Up from $41M the year before."], ["1,200", "People", "Across six countries."], ["32%", "Lower emissions", "Measured against our base year."]),
      graph("Five years of growth", "area", ["Y1", "Y2", "Y3", "Y4", "Y5"], { Revenue: [26, 30, 35, 41, 48] }, "Every business line contributed to this year's result."),
      graph("Where income comes from", "doughnut", ["Services", "Products", "Licences", "Other"], { Share: [46, 31, 17, 6] }, "Services remain the largest part, while licences grew fastest."),
      cards("What we invested in", ["People", "Training for every employee.", "graduation"], ["Technology", "One modern platform.", "cloud"], ["Community", "Local grants and volunteering.", "heart"]),
      close("Thank you", "To our customers, partners and people"),
    ],
  },
  {
    id: "business-plan", name: "Business Plan", category: "Startup", themes: ["Fine Line", "Porcelain", "Nordic", "Blueprint Blue"],
    description: "A complete plan for a new venture, from customer to cash flow.", bestFor: "New owners, students and loan applications", words: "new venture loan financial model",
    slides: [
      cover("Business plan", "A neighbourhood café, planned with care", "arches"),
      left("The idea", "sea", "A calm place for good coffee, simple food and quiet work, five minutes from the station."),
      cards("Who we serve", ["Commuters", "Fast, reliable coffee before work.", "clock"], ["Remote workers", "A desk, a plug and good wifi.", "home"], ["Families", "A friendly weekend stop.", "heart"]),
      versus("Our place in the market", ["Nearby chains", "Quick but impersonal", "The same menu everywhere", "Crowded at peak times"], ["Our café", "Staff who know your name", "Local, seasonal food", "Space to sit and stay"]),
      graph("Expected monthly sales", "line", ["Month 1", "Month 3", "Month 6", "Month 9", "Month 12"], { Sales: [9, 14, 21, 26, 31] }, "In thousands. We expect to cover costs in the seventh month."),
      grid("Start-up costs", ["Item", "Cost", "Notes"], ["Fit-out", "$38,000", "Counter, seating, lighting"], ["Equipment", "$22,000", "Espresso machine, fridges"], ["Working cash", "$15,000", "First three months"]),
      steps("Road to opening day", ["Sign the lease", "Location agreed with the owner."], ["Fit out", "Six weeks of building work."], ["Hire", "Two baristas and one cook."], ["Open", "A soft launch for neighbours."]),
      close("Seeking $75,000", "Repaid over five years"),
    ],
  },
  {
    id: "product-launch", name: "Product Launch", category: "Startup", featured: true, themes: ["Hologram", "Cloud White", "Electric Lime", "Midnight Violet"],
    description: "A dramatic reveal that builds desire, then shows the details.", bestFor: "Product and marketing teams", words: "keynote release reveal announcement",
    slides: [
      cover("Meet something new", "The launch event", "orbit"),
      section("It started with a question", "Why should this still be so hard?"),
      right("Designed around your day", "waves", ["Ready in seconds, not minutes", "Works the way you already do", "Quiet when you need to focus"]),
      cards("Three things you will love", ["Effortless", "Set up once and forget about it.", "sparkles"], ["Fast", "Every action feels instant.", "zap"], ["Private", "Your data stays yours.", "lock"]),
      stats("Built to a higher standard", ["2x", "Faster", "Than the version it replaces."], ["18h", "Battery", "A full day with room to spare."], ["100%", "Recycled case", "Made with less impact."]),
      line("Available soon", ["Today", "Pre-order", "Reserve yours online."], ["Week 2", "First deliveries", "In five countries."], ["Week 6", "Everywhere", "In all stores."]),
      close("Be the first to try it", "yourproduct.com"),
    ],
  },
  {
    id: "marketing-plan", name: "Marketing Plan", category: "Marketing", featured: true, themes: ["Sunset Studio", "Pitch Deck", "Bubblegum", "Data Lab"],
    description: "Audience, channels, calendar and budget in one shareable plan.", bestFor: "Marketing managers and agencies", words: "campaign channels audience budget calendar",
    slides: [
      cover("Marketing plan", "Reaching the right people this year", "waves"),
      stats("What we want to achieve", ["+40%", "Website visits", "From search and social."], ["3,000", "New leads", "Ready for the sales team."], ["25%", "Lower cost", "For every new customer."]),
      cols("Who we are talking to", ["Busy planners", "They want proof and a quick answer. Reach them with search and short case studies."], ["Curious explorers", "They enjoy stories and discovery. Reach them with video and events."]),
      cards("Channels we will use", ["Search", "Answer real questions.", "search"], ["Social", "Show the people behind the work.", "message"], ["Email", "One useful idea each week.", "mail"], ["Events", "Meet customers face to face.", "calendar"]),
      grid("Campaign calendar", ["Quarter", "Theme", "Main channel", "Goal"], ["Q1", "New year, new start", "Email", "Sign-ups"], ["Q2", "Customer stories", "Video", "Awareness"], ["Q3", "Back to business", "Search", "Leads"], ["Q4", "Year-end offer", "Social", "Sales"]),
      graph("How we will spend the budget", "pie", ["Content", "Ads", "Events", "Tools"], { Budget: [38, 32, 20, 10] }, "Most of the budget goes to content that keeps working after the campaign ends."),
      close("Next step", "Approve the first campaign brief"),
    ],
  },
  {
    id: "social-report", name: "Social Media Report", category: "Marketing", themes: ["Bubblegum", "Memphis Pop", "Hologram", "Lavender Mist"],
    description: "Show growth, best posts and what to do next, at a glance.", bestFor: "Social media managers and creators", words: "instagram analytics engagement followers content",
    slides: [
      cover("Social media report", "Monthly performance", "bauhaus"),
      stats("This month", ["12.4K", "New followers", "Our best month so far."], ["6.8%", "Engagement", "Above our usual 5%."], ["310K", "People reached", "Across all channels."]),
      graph("Followers over time", "line", ["Jan", "Feb", "Mar", "Apr", "May", "Jun"], { "Channel A": [20, 24, 29, 36, 44, 56], "Channel B": [14, 15, 18, 21, 27, 33] }, "In thousands. Short videos drove most of the growth."),
      gallery("Posts people loved", ["Behind the scenes", "A day with the team.", "city"], ["Quick tip", "Saved more than any other post.", "chip"], ["Customer story", "The most shared of the month.", "pulse"]),
      versus("What we learned", ["Do more", "Short videos under 30 seconds", "Real people, not stock pictures", "Posts before 9 in the morning"], ["Do less", "Long captions", "Posting only links", "Several posts in one hour"]),
      cards("Plan for next month", ["Series", "One weekly tip, same day.", "calendar"], ["Community", "Reply within two hours.", "message"], ["Partners", "Two guest takeovers.", "handshake"]),
      close("Questions?", "Full numbers in the shared sheet"),
    ],
  },
  {
    id: "brand-guidelines", name: "Brand Guidelines", category: "Marketing", themes: ["Swiss Press", "Mono Light", "Memphis Pop", "Mono Dark"],
    description: "Keep every design consistent with clear rules for voice and visuals.", bestFor: "Designers and brand teams", words: "identity logo colour typography voice",
    slides: [
      cover("Brand guidelines", "How we look, sound and feel", "bauhaus"),
      right("Our purpose", "arches", "We make complicated things feel simple. Every design, word and picture should do the same."),
      cards("What we stand for", ["Clear", "Say one thing at a time.", "lightbulb"], ["Warm", "Write as you would speak.", "heart"], ["Bold", "Choose, do not decorate.", "zap"]),
      versus("Using the logo", ["Always", "Leave clear space on every side", "Use the approved colours", "Keep it readable when small"], ["Never", "Stretch or rotate it", "Add shadows or outlines", "Place it on a busy picture"]),
      grid("Typography", ["Use", "Style", "Size", "Spacing"], ["Headline", "Bold", "48", "Tight"], ["Subheading", "Bold", "28", "Normal"], ["Body", "Regular", "18", "Open"]),
      cols("Our voice", ["We say", "“You can change this later.” Short, helpful and calm."], ["We avoid", "“Users may subsequently modify configurations.” Long words hide the meaning."]),
      close("When in doubt, ask", "brand@yourcompany.com"),
    ],
  },
  {
    id: "case-study", name: "Customer Case Study", category: "Marketing", themes: ["Glacier", "Trust", "Cloud White", "Consultant"],
    description: "Tell a customer's success story from challenge to result.", bestFor: "Sales, agencies and freelancers", words: "success story client results portfolio proof",
    slides: [
      cover("How one team saved a day a week", "Customer case study", "network"),
      left("The customer", "city", "A regional services company with 140 people, four offices and more requests than it could handle."),
      cards("The challenge", ["Slow replies", "Customers waited two days for an answer.", "clock"], ["Lost requests", "One in ten was never answered.", "mail"], ["No overview", "Managers could not see the queue.", "search"]),
      steps("What we did", ["Listened", "Interviews with twelve staff members."], ["Simplified", "One form replaced four."], ["Trained", "Two short sessions for each office."], ["Improved", "Weekly checks for three months."]),
      graph("Reply time in hours", "column", ["Before", "Month 1", "Month 2", "Month 3"], { Hours: [48, 30, 14, 6] }, "Average time to the first answer, measured across all offices."),
      quote("For the first time, everybody knows what is happening. We would never go back.", "Operations manager"),
      close("Could this be your team?", "Book a 30-minute call"),
    ],
  },
  {
    id: "lesson-plan", name: "Interactive Lesson", category: "Education", featured: true, themes: ["Comic Strip", "Peach Fuzz", "Sage Garden", "Ocean Breeze"],
    description: "A friendly lesson with goals, explanation, practice and review.", bestFor: "Teachers and tutors", words: "school teaching class students science kids",
    slides: [
      cover("The water cycle", "Science lesson", "sea"),
      cards("Today you will learn", ["What", "Where rain comes from.", "cloud"], ["How", "The four stages of the cycle.", "globe"], ["Why", "Why clean water matters.", "heart"]),
      steps("The four stages", ["Evaporation", "The sun warms water and turns it into vapour."], ["Condensation", "Vapour cools and forms clouds."], ["Precipitation", "Water falls as rain, snow or hail."], ["Collection", "Water gathers in rivers, lakes and seas."]),
      right("Did you know?", "hills", "The water you drink today has been moving around the Earth for billions of years."),
      versus("Vapour or liquid?", ["Vapour", "You cannot see it", "It rises into the air", "It forms when water warms"], ["Liquid", "You can see and touch it", "It flows downhill", "It forms when vapour cools"]),
      cards("Your turn", ["Draw it", "Sketch the cycle with four arrows.", "palette"], ["Say it", "Explain one stage to a partner.", "message"], ["Try it", "Watch a covered glass of warm water.", "microscope"]),
      { layout: "bullets", title: "Quick check", numbered: true, bullets: ["What gives the cycle its energy?", "What are clouds made of?", "Name two places where water collects.", "What would happen without evaporation?"] },
      close("Great work today", "Homework: find the cycle in your kitchen"),
    ],
  },
  {
    id: "thesis-defense", name: "Thesis Defence", category: "Education", themes: ["Marble", "Paper", "Ivory Editorial", "Fine Line"],
    description: "A calm, academic structure from research question to conclusion.", bestFor: "Bachelor, master and doctoral students", words: "academic research university dissertation defense",
    slides: [
      cover("Your thesis title goes here", "Name, department and supervisor", "books"),
      right("Research question", "globe", "How do shared green spaces affect the wellbeing of people living in dense cities?"),
      cols("Why it matters", ["What is known", "Earlier work links parks with lower stress, mostly in small towns."], ["What is missing", "Few studies look at dense districts, or follow the same people over time."]),
      steps("Method", ["Sample", "320 adults in four districts."], ["Survey", "Three rounds over twelve months."], ["Mapping", "Distance to the nearest green space."], ["Analysis", "Regression with district controls."]),
      graph("Main result", "bar", ["Under 5 min", "5-10 min", "10-20 min", "Over 20 min"], { "Wellbeing score": [78, 74, 66, 61] }, "Scores fall as the walk to green space becomes longer."),
      versus("Reading the results", ["What they support", "Closer spaces relate to higher scores", "The pattern holds in all districts", "Small spaces also help"], ["What to be careful about", "Scores are self-reported", "One city only", "Income explains a part"]),
      cards("Contribution", ["Theory", "Adds distance as a measure.", "brain"], ["Method", "A survey others can repeat.", "microscope"], ["Practice", "Guidance for city planners.", "map-pin"]),
      close("Thank you", "I welcome your questions"),
    ],
  },
  {
    id: "workshop", name: "Training Workshop", category: "Education", themes: ["Lavender Mist", "Pitch Deck", "Peach Fuzz", "Nordic"],
    description: "Keep people involved with an agenda, exercises and takeaways.", bestFor: "Trainers, HR and coaches", words: "course training skills hr onboarding",
    slides: [
      cover("Giving useful feedback", "A two-hour workshop", "network"),
      line("Our time together", ["0:00", "Welcome", "Goals and introductions."], ["0:20", "The model", "Three simple steps."], ["0:50", "Practice", "Work in pairs."], ["1:40", "Wrap up", "Your own next step."]),
      left("Why feedback fails", "waves", ["It comes too late", "It judges the person, not the action", "It offers no next step"]),
      steps("A simple model", ["Situation", "Say when and where it happened."], ["Behaviour", "Describe what you saw or heard."], ["Impact", "Explain the effect it had."]),
      versus("Hear the difference", ["Vague", "“You are careless.”", "“Be more professional.”", "“Good job!”"], ["Useful", "“Two totals were wrong on page 3.”", "“Please send the agenda a day before.”", "“Your summary helped us decide.”"]),
      cards("Practise in pairs", ["Round 1", "Give one piece of positive feedback.", "thumbs-up"], ["Round 2", "Give one suggestion.", "lightbulb"], ["Round 3", "Swap roles and compare.", "users"]),
      close("One thing to try tomorrow", "Write it down and share it"),
    ],
  },
  {
    id: "book-review", name: "Book Review", category: "Education", themes: ["Retro Sunset", "Ivory Editorial", "Cherry Blossom", "Paper"],
    description: "Present a book's story, characters and ideas with style.", bestFor: "Students and book clubs", words: "literature reading novel story report",
    slides: [
      cover("Book title", "By the author's name", "books"),
      left("The story in brief", "sea", "A young sailor leaves home to find a missing brother, and discovers how much the sea can change a person."),
      cards("Main characters", ["The sailor", "Brave, stubborn and often lonely.", "compass"], ["The captain", "Strict, with a hidden past.", "shield"], ["The brother", "Known only through his letters.", "mail"]),
      line("How the plot unfolds", ["Start", "Departure", "A letter arrives without a name."], ["Middle", "The storm", "The crew turns against the captain."], ["End", "The island", "The truth is not what we expected."]),
      quote("The sea does not keep secrets. It only waits for someone to ask.", "A line to remember"),
      cols("Themes", ["Belonging", "Home is shown as people, not a place."], ["Courage", "Asking for help is the hardest act in the book."]),
      close("Would I recommend it?", "Yes, to anyone who loves a slow adventure"),
    ],
  },
  {
    id: "ai-strategy", name: "AI Strategy", category: "Technology", featured: true, themes: ["Aurora Night", "Neon Grid", "Hologram", "Data Lab"],
    description: "Explain where AI helps, what it needs and how to adopt it safely.", bestFor: "Technology leaders and innovation teams", words: "artificial intelligence machine learning digital transformation",
    slides: [
      cover("Putting AI to work", "A practical strategy", "chip"),
      cards("Where AI helps us most", ["Service", "Draft answers for people to check.", "message"], ["Operations", "Spot delays before they grow.", "settings"], ["Insight", "Summaries of long documents.", "search"], ["Creation", "First versions, much faster.", "palette"]),
      versus("What AI is good at", ["Leave to AI", "Finding patterns in many records", "First drafts and summaries", "Repeated, clear tasks"], ["Leave to people", "Final decisions", "Sensitive conversations", "New and unclear problems"]),
      steps("How we will adopt it", ["Choose", "Two small, useful cases."], ["Test", "Four weeks with a real team."], ["Check", "Quality, cost and safety."], ["Scale", "Only what has proved its value."]),
      cards("Rules we will not break", ["Privacy", "No personal data without consent.", "lock"], ["Oversight", "A person approves each decision.", "users"], ["Honesty", "We say when AI was used.", "scale"]),
      line("The first year", ["Q1", "Pilot", "Two teams, two use cases."], ["Q2", "Train", "Skills for every department."], ["Q3", "Extend", "Five more teams."], ["Q4", "Review", "Keep, improve or stop."]),
      close("Start small, learn fast", "Choose the first pilot today"),
    ],
  },
  {
    id: "product-roadmap", name: "Product Roadmap", category: "Technology", themes: ["Circuit Board", "Blueprint Blue", "Graphite", "Terminal"],
    description: "Share priorities, releases and trade-offs with every stakeholder.", bestFor: "Product managers and engineering leads", words: "software release planning agile features",
    slides: [
      cover("Product roadmap", "What we build next and why", "network"),
      right("Our direction", "peaks", "Make the everyday tasks effortless, so people can spend their time on the work that matters."),
      line("Release plan", ["Now", "Reliability", "Faster loading and fewer errors."], ["Next", "Collaboration", "Comments and shared views."], ["Later", "Automation", "Rules that run by themselves."], ["Exploring", "Mobile", "Research with 20 customers."]),
      grid("How we chose", ["Idea", "Value", "Effort", "Decision"], ["Faster search", "High", "Low", "Now"], ["Shared views", "High", "Medium", "Next"], ["Custom rules", "Medium", "High", "Later"], ["New colours", "Low", "Low", "Not planned"]),
      graph("What customers ask for", "bar", ["Speed", "Sharing", "Reports", "Mobile"], { Requests: [142, 118, 74, 61] }, "Requests counted from support and interviews."),
      cards("What we need", ["Design", "Early tests with real customers.", "palette"], ["Data", "Clear measures before launch.", "database"], ["Support", "Help pages on day one.", "book-open"]),
      close("Tell us what you think", "product@yourcompany.com"),
    ],
  },
  {
    id: "security-training", name: "Security Awareness", category: "Technology", themes: ["Terminal", "Neon Grid", "Graphite", "Trust"],
    description: "Teach safe habits with plain language and real situations.", bestFor: "IT and compliance teams", words: "cyber security phishing password training it",
    slides: [
      cover("Stay safe online", "Security basics for everyone", "shield"),
      cards("The most common tricks", ["Fake emails", "A message that rushes you to click.", "mail"], ["False calls", "Someone claims to be from support.", "phone"], ["Lost devices", "A laptop left on the train.", "smartphone"]),
      versus("Is this message real?", ["Warning signs", "It asks for a password", "The address looks slightly wrong", "It says you must act now"], ["What to do", "Do not click anything", "Check with the sender another way", "Report it to IT"]),
      steps("A strong account in four steps", ["Long password", "Use four random words."], ["Password manager", "Never reuse a password."], ["Second step", "Turn on two-step sign-in."], ["Updates", "Install them the same day."]),
      left("If something goes wrong", "pulse", ["Stay calm and stop typing", "Disconnect from the network", "Call IT right away, any hour", "Tell us everything. Nobody gets blamed."]),
      { layout: "bullets", title: "Remember", bullets: ["IT will never ask for your password", "Lock your screen when you stand up", "When you are unsure, ask first"] },
      close("Thank you for keeping us safe", "Report problems to security@yourcompany.com"),
    ],
  },
  {
    id: "portfolio", name: "Creative Portfolio", category: "Creative", featured: true, themes: ["Mono Dark", "Swiss Press", "Electric Lime", "Memphis Pop"],
    description: "Show your best work with confident layouts and room to breathe.", bestFor: "Designers, photographers and freelancers", words: "design work showcase freelancer artist",
    slides: [
      cover("Your name", "Designer and art director", "bauhaus"),
      right("Hello", "arches", "I help brands say more with less. My work moves between identity, print and digital products."),
      gallery("Selected work", ["Identity", "A new face for a city museum.", "arches"], ["Packaging", "Tea that tells a story.", "leaves"], ["Digital", "A calmer banking app.", "waves"]),
      left("Project in focus", "city", "The museum wanted to feel open to everyone. We built a system of simple shapes that children can draw and curators can trust."),
      steps("How I work", ["Listen", "Understand people first."], ["Sketch", "Many ideas, quickly."], ["Refine", "Keep only what is needed."], ["Deliver", "Files and rules that last."]),
      quote("Working together felt easy, and the result still looks fresh three years later.", "A happy client"),
      close("Let us make something", "hello@yourname.com"),
    ],
  },
  {
    id: "photo-story", name: "Travel Story", category: "Creative", themes: ["Desert Dune", "Ocean Breeze", "Retro Sunset", "Northern Lights"],
    description: "Turn a journey into a visual story people want to follow.", bestFor: "Travel writers, guides and families", words: "trip travel guide itinerary holiday vacation tourism",
    slides: [
      cover("Seven days by the sea", "A travel story", "sea"),
      right("Why we went", "hills", "We wanted fewer plans and more horizon: small towns, slow trains and dinners that last all evening."),
      line("The route", ["Day 1", "Arrival", "Old harbour and grilled fish."], ["Day 3", "The coast road", "Cliffs, coves and one flat tyre."], ["Day 5", "The islands", "Two ferries and no signal."], ["Day 7", "Home", "Sand in every bag."]),
      gallery("Places to remember", ["The harbour", "Best at six in the morning.", "city"], ["The ridge", "Two hours up, worth every step.", "peaks"], ["The garden", "Lemon trees and shade.", "leaves"]),
      cards("Good to know", ["When to go", "May or September.", "calendar"], ["Getting around", "Trains, then a small car.", "map-pin"], ["What to pack", "Light shoes and a warm layer.", "sun"], ["What to eat", "Whatever the boat brought in.", "utensils"]),
      quote("The best days had no plan at all.", "From the travel diary"),
      close("Where next?", "Send us your ideas"),
    ],
  },
  {
    id: "event-proposal", name: "Event Proposal", category: "Creative", themes: ["Carnival", "Art Deco", "Burgundy Velvet", "Sunset Studio"],
    description: "Sell the idea, the experience and the numbers behind your event.", bestFor: "Event planners and sponsors", words: "conference festival sponsor party celebration",
    slides: [
      cover("A night of light and sound", "Event proposal", "orbit"),
      left("The idea", "city", "One evening that brings together music, food and local makers in the old market hall."),
      stats("Expected reach", ["1,500", "Guests", "Tickets and invitations."], ["40", "Local makers", "Food, craft and design."], ["6h", "Programme", "From sunset to midnight."]),
      line("The evening", ["18:00", "Doors open", "Welcome drinks and market."], ["19:30", "Live music", "Three local bands."], ["21:30", "Light show", "The main moment."], ["23:00", "Late set", "Until midnight."]),
      grid("Partner packages", ["Package", "What you get", "Price"], ["Friend", "Logo on the website", "$1,000"], ["Partner", "Stand and 20 tickets", "$4,000"], ["Host", "Name on the main stage", "$12,000"]),
      cards("Why take part", ["Visibility", "Seen before, during and after.", "megaphone"], ["Connection", "Meet a loyal local crowd.", "handshake"], ["Impact", "Profits support young artists.", "heart"]),
      close("Join us", "Confirm your package by the end of the month"),
    ],
  },
  {
    id: "wedding", name: "Wedding Plan", category: "Lifestyle", themes: ["Champagne", "Cherry Blossom", "Rose Quartz", "Botanical"],
    description: "An elegant guide for the couple, family and suppliers.", bestFor: "Couples and wedding planners", words: "marriage ceremony celebration love invitation",
    slides: [
      cover("Together at last", "Our wedding day", "petals"),
      right("Our story", "arches", "We met on a rainy Tuesday, shared one umbrella and never really gave it back."),
      line("The day", ["15:00", "Ceremony", "In the garden, under the old oak."], ["16:30", "Drinks", "Photos and lemonade on the lawn."], ["18:30", "Dinner", "Long tables and short speeches."], ["21:00", "Dancing", "Please bring good shoes."]),
      cards("Helpful details", ["Getting there", "Shuttle from the station at 14:00.", "map-pin"], ["What to wear", "Summer formal, flat heels for grass.", "sparkles"], ["Children", "Very welcome, with a play corner.", "heart"], ["Food", "Tell us about any allergies.", "utensils"]),
      grid("Who to call", ["Topic", "Person", "Phone"], ["Transport", "Best man", "000 000 001"], ["Venue", "Planner", "000 000 002"], ["Music", "Maid of honour", "000 000 003"]),
      close("We cannot wait to see you", "Please reply by the first of the month"),
    ],
  },
  {
    id: "wellness", name: "Wellness Programme", category: "Lifestyle", themes: ["Trust", "Botanical", "Ocean Breeze", "Peach Fuzz"],
    description: "A warm, clear plan for healthier habits at work or at home.", bestFor: "Coaches, clinics and HR teams", words: "health fitness nutrition mental wellbeing care",
    slides: [
      cover("Feel better in 30 days", "A gentle wellness programme", "pulse"),
      cards("Four simple pillars", ["Move", "Twenty minutes a day.", "zap"], ["Eat", "More plants, more colour.", "leaf"], ["Rest", "A steady bedtime.", "clock"], ["Connect", "One real conversation.", "users"]),
      line("Your month", ["Week 1", "Notice", "Write down how you feel."], ["Week 2", "Begin", "Add one short walk."], ["Week 3", "Build", "Plan simple meals."], ["Week 4", "Keep", "Choose what stays."]),
      left("Start where you are", "leaves", "Small steps repeated often beat a perfect plan. If you miss a day, simply begin again tomorrow."),
      versus("Easy swaps", ["Instead of", "The lift for two floors", "Lunch at your desk", "Your phone in bed"], ["Try", "The stairs", "Ten minutes outside", "A few pages of a book"]),
      { layout: "text", title: "Please note", body: "This programme offers general advice. Talk to your doctor before you start if you have a health condition, or if something does not feel right." },
      close("You are ready", "Pick your first small step"),
    ],
  },
  {
    id: "sustainability", name: "Sustainability Report", category: "Lifestyle", themes: ["Forest Canopy", "Botanical", "Sage Garden", "Mountain Stone"],
    description: "Report progress on climate goals with honesty and clarity.", bestFor: "Companies, schools and non-profits", words: "climate environment green esg carbon nature",
    slides: [
      cover("Growing with care", "Sustainability report", "leaves"),
      stats("Progress this year", ["-21%", "Energy use", "After new lighting and heating."], ["68%", "Waste recycled", "Up from 52%."], ["4,000", "Trees planted", "With local schools."]),
      graph("Emissions by source", "column", ["Buildings", "Travel", "Supplies", "Waste"], { "Last year": [420, 310, 540, 90], "This year": [330, 260, 510, 70] }, "Tonnes of CO2. Supplies are the largest part, and our next focus."),
      cards("What we changed", ["Energy", "Renewable power in every office.", "sun"], ["Travel", "Trains for trips under five hours.", "plane"], ["Supplies", "A shorter list of better partners.", "truck"]),
      cols("Being honest", ["What went well", "Energy fell faster than planned, and staff ideas made the difference."], ["What we missed", "Packaging did not improve. A new supplier starts next spring."]),
      line("Our path", ["2025", "Measure", "Every source counted."], ["2027", "Halve", "Emissions from buildings."], ["2030", "Lead", "Net zero in our own work."]),
      close("Everyone plays a part", "Share your idea with the green team"),
    ],
  },
  {
    id: "resume", name: "Visual Résumé", category: "Lifestyle", themes: ["Nordic", "Mono Light", "Porcelain", "Midnight Pearl"],
    description: "Introduce yourself with your experience, skills and results.", bestFor: "Job seekers and speakers", words: "cv career job interview personal profile",
    slides: [
      cover("Your name", "Project manager who gets things finished", "arches"),
      left("About me", "peaks", "Eight years of leading teams through complex projects. I keep plans simple, people informed and promises realistic."),
      line("Experience", ["2017", "Coordinator", "Learned the craft in a small agency."], ["2020", "Project manager", "Led six teams at once."], ["2023", "Senior manager", "Responsible for the largest client."]),
      stats("Results I am proud of", ["32", "Projects delivered", "Across four industries."], ["96%", "On time", "Measured over five years."], ["12", "People coached", "Three now lead teams."]),
      cards("What I bring", ["Planning", "Clear steps and realistic dates.", "calendar"], ["Communication", "No surprises for anyone.", "message"], ["Calm", "Good decisions under pressure.", "shield"], ["Tools", "Comfortable with modern software.", "settings"]),
      quote("The person you want in the room when a project gets difficult.", "Former manager"),
      close("Let us talk", "you@email.com"),
    ],
  },
];
