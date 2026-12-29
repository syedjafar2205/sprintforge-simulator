export type AssessmentIconKind = "ai" | "java" | "python" | "sql" | "db" | "js" | "dsa" | "cs";

export interface SkillAssessmentSpec {
  id: string;
  title: string;
  subtitle: string;
  overview: string;
  icon: AssessmentIconKind;
  durationMinutes: number;
  maxAttempts: number;
  targetLang: "python" | "java" | "sql";
  targetDifficulty: "Easy" | "Medium" | "Hard" | "Top75";
  targetSearchKeyword?: string;
  topicsCovered: string[];
  prepCourses: Array<{
    title: string;
    level: string;
    href: string;
  }>;
}

export const SKILL_ASSESSMENTS: SkillAssessmentSpec[] = [
  {
    id: "java-fundamentals",
    title: "Java Fundamentals",
    subtitle: "Verify your core Java syntax, types, loops, methods & arrays in 25 minutes.",
    overview:
      "Mastery of Java fundamentals is essential for campus placements and enterprise backend roles. This assessment tests variables, control flow, arrays, strings, collections basics, and clean problem-solving in Java 17.",
    icon: "java",
    durationMinutes: 25,
    maxAttempts: 3,
    targetLang: "java",
    targetDifficulty: "Easy",
    topicsCovered: [
      "Variables, Types & Casting",
      "Loops & Conditionals",
      "Strings & StringBuilder",
      "Arrays & ArrayList",
      "Methods & Recursion",
      "Exception Handling",
    ],
    prepCourses: [
      { title: "What is Java? Zero to Hero", level: "Beginner", href: "/learn?track=java" },
      { title: "Java Coding Playground", level: "Hands-on", href: "/playground" },
    ],
  },
  {
    id: "oop-in-java",
    title: "Object-Oriented Programming in Java",
    subtitle: "Test classes, encapsulation, inheritance, polymorphism & HashMap internals.",
    overview:
      "Object-Oriented Programming is the #1 topic asked in Java technical rounds. This assessment validates your ability to design clean classes, apply interfaces and polymorphism, and reason about Java collections.",
    icon: "java",
    durationMinutes: 30,
    maxAttempts: 3,
    targetLang: "java",
    targetDifficulty: "Medium",
    topicsCovered: [
      "Classes & Encapsulation",
      "Inheritance & Method Overriding",
      "Interfaces & Abstraction",
      "Polymorphism in Practice",
      "equals() & hashCode() Contract",
      "Collections & Generics",
    ],
    prepCourses: [
      { title: "Java OOP & Collections Track", level: "Beginner", href: "/learn?track=java" },
      { title: "Fresher Java Interview Round", level: "Interview", href: "/interviews" },
    ],
  },
  {
    id: "python-fundamentals",
    title: "Python Fundamentals",
    subtitle: "Assess Python lists, dicts, functions, slicing & clean algorithmic thinking.",
    overview:
      "Python is the fastest-growing language for software, data, and AI roles. This assessment checks your fluency with Pythonic data structures, loops, functions, string manipulation, and edge-case handling.",
    icon: "python",
    durationMinutes: 25,
    maxAttempts: 3,
    targetLang: "python",
    targetDifficulty: "Easy",
    topicsCovered: [
      "Lists, Tuples & Slicing",
      "Dictionaries & Sets (O(1) Lookups)",
      "Functions & Default Args",
      "List Comprehensions",
      "String & Frequency Patterns",
      "Error Handling",
    ],
    prepCourses: [
      { title: "What is Python? Zero to Hero", level: "Beginner", href: "/learn?track=python" },
      { title: "Python Browser Sandbox", level: "Hands-on", href: "/playground" },
    ],
  },
  {
    id: "sql-fundamentals",
    title: "SQL Fundamentals",
    subtitle: "Get your SQL SkillScore on SELECT, WHERE, JOINs, GROUP BY & aggregations.",
    overview:
      "Mastery of SQL is a must-have skill for backend, full-stack, QA, and data engineers. This assessment tests introductory-to-intermediate PostgreSQL queries including filtering, joins, grouping, and subqueries.",
    icon: "sql",
    durationMinutes: 30,
    maxAttempts: 3,
    targetLang: "sql",
    targetDifficulty: "Easy",
    topicsCovered: [
      "CRUD Operations",
      "SELECT & WHERE Clauses",
      "INNER & LEFT JOINs",
      "GROUP BY & HAVING",
      "ORDER BY & LIMIT",
      "NULL Handling & Aggregations",
    ],
    prepCourses: [
      { title: "Visual SQL Complete Track", level: "Beginner", href: "/learn?track=sql" },
      { title: "Live PostgreSQL Lab", level: "Hands-on", href: "/tools" },
    ],
  },
  {
    id: "relational-db-design",
    title: "Relational Database Design & Window SQL",
    subtitle: "Validate indexing, CTEs, DENSE_RANK, deduplication & query optimization.",
    overview:
      "Product companies test whether you can write production-grade analytical SQL and design normalized schemas. Practice ranking functions, multi-table joins, and composite index thinking.",
    icon: "db",
    durationMinutes: 30,
    maxAttempts: 3,
    targetLang: "sql",
    targetDifficulty: "Medium",
    topicsCovered: [
      "Primary & Foreign Keys",
      "Window Functions (RANK / DENSE_RANK)",
      "CTEs & Subqueries",
      "Composite Indexes",
      "Duplicate & Retention Queries",
      "Transaction Safety",
    ],
    prepCourses: [
      { title: "SQL Indexing & Window Functions", level: "Intermediate", href: "/learn?track=sql" },
      { title: "Database Sprint Workspace", level: "Project", href: "/workspace" },
    ],
  },
  {
    id: "gen-ai-fundamentals",
    title: "Generative AI Fundamentals",
    subtitle: "Check your readiness in Prompts, RAG pipelines, Tool-Calling & AI Agents.",
    overview:
      "Modern engineering teams expect freshers to understand how LLMs, embeddings, RAG retrieval, and structured tool-calling agents work in production without hallucinating.",
    icon: "ai",
    durationMinutes: 25,
    maxAttempts: 3,
    targetLang: "python",
    targetDifficulty: "Top75",
    topicsCovered: [
      "LLMs vs Rule-Based Code",
      "Structured Prompt Engineering",
      "Embeddings & Semantic Search",
      "RAG Pipelines & Citations",
      "Tool-Calling & JSON Schemas",
      "Evaluation & Guardrails",
    ],
    prepCourses: [
      { title: "AI & Agentic AI Academy (176 Lessons)", level: "Beginner", href: "/ai-academy" },
      { title: "25 Interactive AI Labs", level: "Hands-on", href: "/ai-academy" },
    ],
  },
  {
    id: "dsa-placement-75",
    title: "Must-Do 75 DSA & Algorithms",
    subtitle: "High-frequency sliding window, two pointers, hash maps, trees & DP patterns.",
    overview:
      "Designed around the exact coding patterns asked in Cloud Scale Tech, Big Tech Pattern, Product Craft, Enterprise Digital OA, and Specialist Tech OA online assessments. Prove your speed and edge-case accuracy.",
    icon: "dsa",
    durationMinutes: 45,
    maxAttempts: 3,
    targetLang: "python",
    targetDifficulty: "Medium",
    topicsCovered: [
      "Two Pointers & Sliding Window",
      "Hash Maps & Prefix Sums",
      "Stacks, Queues & Linked Lists",
      "Binary Search Patterns",
      "Trees, BFS & DFS",
      "Dynamic Programming Basics",
    ],
    prepCourses: [
      { title: "Visual Algorithms & DSA Track", level: "Intermediate", href: "/learn?track=java" },
      { title: "4-Round Fresher Interview Prep", level: "Interview", href: "/interviews" },
    ],
  },
  {
    id: "core-cs-engineering",
    title: "Core CS & Backend Engineering",
    subtitle: "Validate OS, DBMS, Networking (DNS/HTTP/TLS), REST APIs & Clean Code.",
    overview:
      "Strong computer science fundamentals separate confident freshers from rote memorizers. Test your understanding of HTTP, REST, concurrency, and system reliability.",
    icon: "cs",
    durationMinutes: 30,
    maxAttempts: 3,
    targetLang: "java",
    targetDifficulty: "Top75",
    topicsCovered: [
      "HTTP, REST & Status Codes",
      "DNS, TCP & TLS Handshake",
      "Process vs Thread & Locks",
      "ACID Transactions",
      "Caching & Rate Limiting",
      "API Security Basics",
    ],
    prepCourses: [
      { title: "Core CS & System Design Visuals", level: "Beginner", href: "/learn?track=core_cs" },
      { title: "API Sandbox & Company Tools", level: "Hands-on", href: "/tools" },
    ],
  },
  {
    id: "advanced-ai-multimodal",
    title: "Multimodal & Advanced AI Engineering",
    subtitle: "Validate LoRA/QLoRA, KV Cache, Vision-Language Models, MCP & RAG Triad evaluation.",
    overview:
      "Built for AI engineering roles shipping real multimodal and agentic systems. Covers parameter-efficient fine-tuning, fast inference optimization, visual question answering (VQA), MCP tool governance, and automated eval gates.",
    icon: "ai",
    durationMinutes: 35,
    maxAttempts: 3,
    targetLang: "python",
    targetDifficulty: "Medium",
    topicsCovered: [
      "LoRA, QLoRA & 4-Bit Quantization",
      "KV Cache & Paged Attention",
      "Vision-Language Models & VQA",
      "Model Context Protocol (MCP)",
      "Prompt Injection & AI Red Teaming",
      "RAG Triad & LLM-as-a-Judge QA",
    ],
    prepCourses: [
      { title: "Advanced AI & Multimodal Track", level: "Intermediate", href: "/ai-academy" },
      { title: "Agents & MCP Deep Visuals", level: "Intermediate", href: "/ai-academy" },
    ],
  },
  {
    id: "aiops-mlops-systems",
    title: "AIOps & MLOps Production Systems",
    subtitle: "Test feature stores, model registries, drift detection, CI/CD/CT & auto-remediation.",
    overview:
      "Production AI fails without MLOps and observability. This assessment verifies your ability to version datasets, track experiments, detect model drift, correlate incident alerts, and run safe A/B rollouts.",
    icon: "ai",
    durationMinutes: 30,
    maxAttempts: 3,
    targetLang: "python",
    targetDifficulty: "Medium",
    topicsCovered: [
      "Data & Feature Versioning",
      "Experiment Tracking & Model Registry",
      "CI/CD/CT for ML Pipelines",
      "Drift Monitoring & Alert Correlation",
      "Online vs Offline Feature Stores",
      "A/B Testing & Multi-Armed Bandits",
    ],
    prepCourses: [
      { title: "AIOps & MLOps Visual Track", level: "Intermediate", href: "/ai-academy" },
      { title: "DevOps & CI/CD Visual Track", level: "Intermediate", href: "/learn?track=devops" },
    ],
  },
  {
    id: "data-engineering-lakehouse",
    title: "Data Engineering, Spark & Lakehouse",
    subtitle: "Assess ETL/ELT, Medallion tables, Spark shuffles, Airflow DAGs, CDC & dbt contracts.",
    overview:
      "Data engineering is one of the highest-hiring tracks for freshers and backend engineers. Prove your fluency across SQL analytics, Spark distributed execution, streaming watermarks, and modern lakehouse modeling.",
    icon: "db",
    durationMinutes: 35,
    maxAttempts: 3,
    targetLang: "sql",
    targetDifficulty: "Medium",
    topicsCovered: [
      "ETL vs ELT & Medallion Layers",
      "Delta Lake & Iceberg Open Tables",
      "Apache Spark Driver & Executors",
      "Airflow DAGs, Retries & Sensors",
      "Streaming Watermarks & Debezium CDC",
      "Star Schema, SCDs & dbt Contracts",
    ],
    prepCourses: [
      { title: "Data Engineering & Lakehouse Track", level: "Intermediate", href: "/learn?track=data_eng" },
      { title: "SQL & Databases Visual Course", level: "Beginner", href: "/learn?track=sql" },
    ],
  },
  {
    id: "cloud-zero-trust-security",
    title: "Cloud Architecture & Zero-Trust Security",
    subtitle: "Verify Kubernetes, VPC networking, IAM least privilege, PKI/TLS & Zero Trust PEP/PDP.",
    overview:
      "Every cloud-native engineer needs solid infrastructure and security instincts. Validate your grasp of containers, load balancing, multi-region failover, OIDC/SAML SSO, and Zero-Trust policy enforcement.",
    icon: "cs",
    durationMinutes: 30,
    maxAttempts: 3,
    targetLang: "java",
    targetDifficulty: "Medium",
    topicsCovered: [
      "Containers, Kubernetes & Serverless",
      "VPCs, Subnets, Load Balancers & CDN",
      "Cloud IAM & Secrets Rotation",
      "PKI, TLS & End-to-End Encryption",
      "Zero Trust PEP/PDP & OIDC/SAML SSO",
      "WAF, SIEM/SOAR & Incident Response",
    ],
    prepCourses: [
      { title: "Cloud Computing Visual Track", level: "Intermediate", href: "/learn?track=cloud" },
      { title: "Cybersecurity & Zero Trust Track", level: "Intermediate", href: "/learn?track=cybersec" },
    ],
  },
];
