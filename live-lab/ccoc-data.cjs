'use strict';
module.exports = {
  "rounds": [
    {
      "title": "The Breach Clock",
      "minutes": 12,
      "scene": "A fictional Florida-based healthcare technology provider discovers that an external support portal exposed customer information. Its contractor admits access logging is incomplete. Counsel requests a defensible notification plan before a 4:00 PM executive briefing.",
      "evidence": "EV-01: Firewall log shows public access for 26 hours. EV-02: Contractor confirms emergency access removal. EV-03: Impacted records are still being categorized; the complete record count is unknown.",
      "question": "What should the compliance team do first?",
      "choices": [
        "Begin jurisdiction-specific notification analysis while preserving evidence and documenting uncertainty.",
        "Issue a definitive all-clear because no misuse has been confirmed.",
        "Wait until every impacted individual is identified before beginning any assessment."
      ],
      "consequences": [
        "Legal and response teams can evaluate statutory and contractual triggers while the investigation continues.",
        "Unknown access does not establish absence of misuse; the unsupported statement creates assurance risk.",
        "Delay may consume applicable response windows and prevent preparation of accurate communications."
      ],
      "focus": "Determine which laws, contracts and data categories govern the incident; distinguish evidence from speculation."
    },
    {
      "title": "The Supplier Assurance Gap",
      "minutes": 12,
      "scene": "A key SaaS provider produces a security policy and an expired assurance report. It supports multiple business units and stores information subject to different confidentiality obligations. Procurement wants the contract renewed by tomorrow.",
      "evidence": "EV-04: The assessment was completed 20 months ago. EV-05: The vendor's current subcontractor list is unavailable. EV-06: The master services agreement requires annual evidence review.",
      "question": "Which recommendation best addresses the competing pressures?",
      "choices": [
        "Request current assurance evidence, document the contractual gap and evaluate interim safeguards before approval.",
        "Accept the expired report as conclusive proof of present control effectiveness.",
        "Terminate service immediately without checking continuity impacts."
      ],
      "consequences": [
        "Decision-makers gain a documented supplier-risk review with accountable interim treatment.",
        "An out-of-date report cannot substantiate present operating effectiveness.",
        "Unplanned termination may interrupt critical services without eliminating data-handling obligations."
      ],
      "focus": "Separate mandatory contractual requirements, control evidence and acceptable residual risk."
    },
    {
      "title": "The Executive Compliance Verdict",
      "minutes": 12,
      "scene": "The board requests a one-page verdict after the incident and vendor reviews. Two security controls lack operating evidence. A draft AI-generated report claims that every applicable requirement is satisfied, but its citations have not been validated.",
      "evidence": "EV-07: Two controls have policy documentation but no operating test results. EV-08: The AI report references a nonexistent control identifier. EV-09: The board meets in 20 minutes.",
      "question": "What should the board receive?",
      "choices": [
        "A scoped, evidence-based assessment identifying open gaps, owners, and immediate decisions.",
        "An unqualified compliance certificate based on the AI report.",
        "A list of technical alerts without legal or governance context."
      ],
      "consequences": [
        "The board receives qualified assurance, defined accountability, and measurable corrective priorities.",
        "An unsupported certification increases legal, contractual and reputational exposure.",
        "Uncontextualized alerts obscure applicability, obligations and business accountability."
      ],
      "focus": "Distinguish factual findings, legal conclusions, control validation and AI limitations."
    }
  ],
  "categories": [
    {
      "name": "Cyber Law",
      "items": [
        {
          "q": "What federal law addresses certain unauthorized computer access?",
          "a": "The Computer Fraud and Abuse Act (CFAA)",
          "value": 100
        },
        {
          "q": "Which statute regulates access to stored electronic communications?",
          "a": "The Stored Communications Act (SCA), part of ECPA",
          "value": 200
        },
        {
          "q": "What must a compliance team establish before applying a regulation?",
          "a": "Legal scope and applicability",
          "value": 300
        },
        {
          "q": "Where can binding cyber duties arise beyond legislation?",
          "a": "Contracts and incorporated terms",
          "value": 400
        },
        {
          "q": "How do voluntary guidance and binding law differ?",
          "a": "Binding requirements apply to covered activities; voluntary guidance alone is not mandatory",
          "value": 500
        }
      ]
    },
    {
      "name": "Frameworks",
      "items": [
        {
          "q": "Which organization publishes CSF 2.0?",
          "a": "NIST",
          "value": 100
        },
        {
          "q": "What is the sixth explicit CSF 2.0 function?",
          "a": "Govern",
          "value": 200
        },
        {
          "q": "What does RMF stand for?",
          "a": "Risk Management Framework",
          "value": 300
        },
        {
          "q": "What is a control crosswalk?",
          "a": "Mapping corresponding requirements across frameworks",
          "value": 400
        },
        {
          "q": "Why is framework adoption not automatic legal compliance?",
          "a": "Applicability and operating evidence still require verification",
          "value": 500
        }
      ]
    },
    {
      "name": "Enterprise Risk",
      "items": [
        {
          "q": "Who accepts residual business risk?",
          "a": "An authorized risk owner",
          "value": 100
        },
        {
          "q": "What is residual risk?",
          "a": "Risk remaining after treatment",
          "value": 200
        },
        {
          "q": "What should a risk assessment document besides impact?",
          "a": "Likelihood, uncertainty, rationale, evidence and owner",
          "value": 300
        },
        {
          "q": "Why add expiration to a control exception?",
          "a": "To ensure review and prevent indefinite exposure",
          "value": 400
        },
        {
          "q": "What is missing when an organization has only a security policy?",
          "a": "Evidence that controls actually operate effectively",
          "value": 500
        }
      ]
    },
    {
      "name": "Incident & Privacy",
      "items": [
        {
          "q": "What should investigators preserve before log expiry?",
          "a": "Relevant evidence with integrity and custody records",
          "value": 100
        },
        {
          "q": "What determines notification applicability?",
          "a": "Law, jurisdiction, data types, facts and triggering event",
          "value": 200
        },
        {
          "q": "Why is 'no evidence of misuse' risky with missing logs?",
          "a": "It implies unsupported confidence",
          "value": 300
        },
        {
          "q": "What is data minimization?",
          "a": "Limiting data to what a legitimate purpose needs",
          "value": 400
        },
        {
          "q": "Why review ransom payments with counsel?",
          "a": "Potential sanctions, contractual and legal exposure",
          "value": 500
        }
      ]
    },
    {
      "name": "Audit & Vendors",
      "items": [
        {
          "q": "What does a vendor audit report substantiate?",
          "a": "Controls within its assessed scope and time period",
          "value": 100
        },
        {
          "q": "What is shared responsibility in cloud services?",
          "a": "Allocation of security duties between provider and customer",
          "value": 200
        },
        {
          "q": "What should an auditor do if evidence contradicts a claim?",
          "a": "Report and qualify the finding",
          "value": 300
        },
        {
          "q": "What belongs in a corrective action plan?",
          "a": "Owner, action, due date and verification",
          "value": 400
        },
        {
          "q": "Why validate AI-generated legal references?",
          "a": "AI may fabricate citations or misstate legal scope",
          "value": 500
        }
      ]
    }
  ]
};
