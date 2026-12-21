/**
 * The actions the Assistant agent can take. The model only ever sees these definitions; the work itself
 * runs in the browser against the user's workspace. Tools marked `write` change data. In autonomous mode,
 * which is the default, they run straight away and are recorded in the audit log as the Assistant's; with
 * "ask first" on, the user approves each one before it runs.
 *
 * Deliberately absent: anything that signs, approves or certifies on someone else's behalf (SWMS and
 * induction signatures, permit approval, subcontractor approval, inspection results, ticket records),
 * anything that closes or deletes a record, and anything that changes the team, settings or billing.
 * Those are safety decisions a person must make. The agent says so and points to the right page instead.
 */
export type AgentTool = {
  name: string;
  description: string;
  write: boolean;
  input_schema: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
  };
};

const str = (description: string) => ({ type: "string", description });
const iso = (description: string) => ({
  type: "string",
  description: `${description} Format yyyy-mm-dd.`,
});
const pid = str("Project id from list_projects.");

const SEVERITY = ["Low", "Medium", "High", "Extreme"];
const CATEGORIES = [
  "Falls from height",
  "Plant and vehicles",
  "Manual handling",
  "Electrical",
  "Hazardous substances",
  "Excavation",
  "Noise and dust",
  "Fire",
  "Other",
];

export const AGENT_TOOLS: AgentTool[] = [
  /* ---------- look things up ---------- */
  {
    name: "list_projects",
    write: false,
    description:
      "List every project with its id, status, stage, manager, how many people are signed on right now and hours worked. Use to find a project id.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "list_workers",
    write: false,
    description:
      "List workers with ids, role, employer, assigned projects, which projects they are inducted to, whether they are signed on, and any ticket or licence that has expired or is expiring.",
    input_schema: {
      type: "object",
      properties: {
        project_id: str("Only workers assigned to this project."),
        issues_only: {
          type: "boolean",
          description: "Only workers with an expired or expiring ticket.",
        },
      },
    },
  },
  {
    name: "list_subcontractors",
    write: false,
    description:
      "List subcontractors with approval status, prequalification progress and any insurance or licence that is expired or expiring.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "list_swms",
    write: false,
    description:
      "List safe work method statements with id, project, status, version, high risk flag, steps and who still has to sign. Use to find a SWMS id.",
    input_schema: {
      type: "object",
      properties: {
        project_id: pid,
        unsigned_only: {
          type: "boolean",
          description: "Only active SWMS that someone still has to sign.",
        },
      },
    },
  },
  {
    name: "list_risks",
    write: false,
    description:
      "List the risk register with id, hazard, project, inherent and residual rating, status, owner and review date.",
    input_schema: {
      type: "object",
      properties: { project_id: pid },
    },
  },
  {
    name: "list_permits",
    write: false,
    description:
      "List permits to work with id, type, project, status, validity dates and how many safety checks are ticked.",
    input_schema: { type: "object", properties: { project_id: pid } },
  },
  {
    name: "list_plant",
    write: false,
    description:
      "List plant and equipment with id, status, defects, next service, test and tag date and whether today's pre-start is done.",
    input_schema: { type: "object", properties: { project_id: pid } },
  },
  {
    name: "list_chemicals",
    write: false,
    description:
      "List hazardous chemicals with project, hazard class, storage and whether a current safety data sheet is on file.",
    input_schema: { type: "object", properties: { project_id: pid } },
  },
  {
    name: "list_inspections",
    write: false,
    description:
      "List inspections with id, project, date, status and any failed items.",
    input_schema: { type: "object", properties: { project_id: pid } },
  },
  {
    name: "list_incidents",
    write: false,
    description:
      "List incidents, near misses and hazard reports with id, type, severity, status, notifiable assessment, cause and open actions.",
    input_schema: {
      type: "object",
      properties: {
        project_id: pid,
        open_only: {
          type: "boolean",
          description: "Only incidents not yet closed.",
        },
      },
    },
  },
  {
    name: "list_actions",
    write: false,
    description:
      "List corrective actions with id, project, owner, due date, status and what they came from.",
    input_schema: {
      type: "object",
      properties: {
        project_id: pid,
        status: { type: "string", enum: ["Open", "Done"] },
      },
    },
  },
  {
    name: "list_meetings",
    write: false,
    description:
      "List toolbox talks, pre-start meetings and WHS committee meetings with id, date, project and attendance.",
    input_schema: { type: "object", properties: { project_id: pid } },
  },
  {
    name: "list_defects",
    write: false,
    description:
      "List defects with id, project, location, priority, assignee, due date and status.",
    input_schema: {
      type: "object",
      properties: {
        project_id: pid,
        open_only: {
          type: "boolean",
          description: "Only defects not yet closed.",
        },
      },
    },
  },
  {
    name: "list_rfis",
    write: false,
    description:
      "List RFIs with id, number, subject, who it is to, due date and status.",
    input_schema: { type: "object", properties: { project_id: pid } },
  },
  {
    name: "list_diary",
    write: false,
    description:
      "List the latest site diary entries with weather, summary, delays, safety notes and attendance.",
    input_schema: { type: "object", properties: { project_id: pid } },
  },
  {
    name: "list_programme",
    write: false,
    description:
      "List programme tasks with dates, progress, and whether they need a SWMS before they start.",
    input_schema: { type: "object", properties: { project_id: pid } },
  },
  {
    name: "list_documents",
    write: false,
    description:
      "List policies, procedures and plans with version, review date and how many people have signed.",
    input_schema: { type: "object", properties: { project_id: pid } },
  },
  {
    name: "list_drawings",
    write: false,
    description: "List drawings with number, title and current revision.",
    input_schema: { type: "object", properties: { project_id: pid } },
  },
  {
    name: "list_notices",
    write: false,
    description:
      "List site notices with priority and how many people have read them.",
    input_schema: { type: "object", properties: { project_id: pid } },
  },
  {
    name: "list_visitors",
    write: false,
    description: "List visitors who are currently signed in, and recent ones.",
    input_schema: { type: "object", properties: { project_id: pid } },
  },
  {
    name: "list_emergency",
    write: false,
    description:
      "Emergency details for each project (assembly point, hospital, wardens) and the drills with their next due dates.",
    input_schema: { type: "object", properties: { project_id: pid } },
  },
  {
    name: "safety_stats",
    write: false,
    description:
      "Safety performance numbers: hours worked, lost time and recordable injuries, LTIFR and TRIFR, inspection pass rate, action closure, SWMS signature rate and ticket compliance. Optionally for one project.",
    input_schema: { type: "object", properties: { project_id: pid } },
  },
  {
    name: "list_audit",
    write: false,
    description:
      "The most recent entries in the audit log: who did what, and when.",
    input_schema: {
      type: "object",
      properties: { project_id: pid },
    },
  },
  {
    name: "open_page",
    write: false,
    description:
      "Show the user a link to a page in WHSCOMPLY, for example the SWMS to sign (/dashboard/swms/<id>), the permits page, or an incident (/dashboard/incidents/<id>). Use this to send them somewhere to finish what you cannot do yourself, such as signing, approving or closing something.",
    input_schema: {
      type: "object",
      properties: {
        path: str("Path starting with /dashboard/."),
        label: str("Short link text, for example 'Open the scaffold SWMS'."),
      },
      required: ["path", "label"],
    },
  },

  {
    name: "show_screen",
    write: false,
    description:
      "Open a real WHSCOMPLY screen inside this chat, so the user sees it and can use it right there: the new project form (/dashboard/projects/new), a project, an incident, a SWMS, a register or any other /dashboard page. Use it whenever the user wants to add or create something that has a form, to review or edit a record, or to see a list. The user can type in the screen, press its buttons and save, just as on the full page. Say in one line what the screen is for and what you need from them, then stop and wait; they tell you when they are done. After they save, look the record up to confirm.",
    input_schema: {
      type: "object",
      properties: {
        path: str("Path starting with /dashboard/, for example /dashboard/projects/new or /dashboard/swms/<id>."),
        title: str("Short title shown above the screen, for example 'New project'."),
      },
      required: ["path", "title"],
    },
  },
  {
    name: "ask_user",
    write: false,
    description:
      "Ask the user one to four short questions in the chat, as cards with buttons to tap, and wait for the answers. Use it when you need details to do the job (what kind of project, which site, who it is for) and cannot look them up. Give 2 to 5 options for each question where the answer is a choice; the user can always type their own answer too. Ask everything you need in one call, not one question at a time.",
    input_schema: {
      type: "object",
      properties: {
        questions: {
          type: "array",
          description: "One to four questions.",
          items: {
            type: "object",
            properties: {
              question: str("The question, in one short sentence."),
              options: {
                type: "array",
                items: { type: "string" },
                description: "Suggested answers to tap. Leave out for a free-text answer.",
              },
            },
            required: ["question"],
          },
        },
      },
      required: ["questions"],
    },
  },

  /* ---------- changes ---------- */
  {
    name: "create_action",
    write: true,
    description:
      "Raise a corrective action with an owner and a due date, for example to fix a hazard or follow up an incident.",
    input_schema: {
      type: "object",
      properties: {
        project_id: pid,
        title: str("What has to be done."),
        owner: str(
          "Who is responsible: a name from list_workers or a manager.",
        ),
        due: iso("Due date."),
        source_label: str(
          "Optional: what it came from, such as an incident title.",
        ),
      },
      required: ["project_id", "title", "owner", "due"],
    },
  },
  {
    name: "set_action_status",
    write: true,
    description: "Mark a corrective action done, or reopen it.",
    input_schema: {
      type: "object",
      properties: {
        action_id: str("Id from list_actions."),
        status: { type: "string", enum: ["Open", "Done"] },
      },
      required: ["action_id", "status"],
    },
  },
  {
    name: "report_incident",
    write: true,
    description:
      "Report an incident, near miss or hazard. It starts at Reported with notifiability unassessed: a person must assess and progress it.",
    input_schema: {
      type: "object",
      properties: {
        project_id: pid,
        type: {
          type: "string",
          enum: [
            "Injury",
            "Illness",
            "Property damage",
            "External damage",
            "Environmental incident",
            "Plant or equipment incident",
            "Dangerous incident",
            "Near miss",
            "Hazard",
          ],
        },
        title: str("Short headline."),
        severity: { type: "string", enum: SEVERITY },
        location: str("Where on site."),
        description: str("What happened, factually."),
        people: str("People involved, if any."),
        immediate: str(
          "What was done straight away, such as first aid or making the area safe.",
        ),
        potential: {
          type: "string",
          enum: SEVERITY,
          description:
            "The worst credible outcome had it gone the worst way it reasonably could. Defaults to the severity.",
        },
        date: iso("When it happened. Defaults to today."),
        time: str("24 hour time like 10:30. Defaults to now."),
      },
      required: [
        "project_id",
        "type",
        "title",
        "severity",
        "location",
        "description",
      ],
    },
  },
  {
    name: "add_risk",
    write: true,
    description: "Add a hazard to the risk register with ratings and controls.",
    input_schema: {
      type: "object",
      properties: {
        project_id: pid,
        hazard: str("The hazard."),
        category: { type: "string", enum: CATEGORIES },
        likelihood: {
          type: "integer",
          description: "1 rare to 5 almost certain, before controls.",
        },
        consequence: {
          type: "integer",
          description: "1 insignificant to 5 catastrophic, before controls.",
        },
        controls: str(
          "Specific controls, following the hierarchy of controls.",
        ),
        residual_likelihood: {
          type: "integer",
          description: "1 to 5, after controls.",
        },
        residual_consequence: {
          type: "integer",
          description: "1 to 5, after controls.",
        },
        owner: str("Person responsible."),
        review: iso("Next review date."),
      },
      required: [
        "project_id",
        "hazard",
        "category",
        "likelihood",
        "consequence",
        "controls",
        "owner",
      ],
    },
  },
  {
    name: "schedule_talk",
    write: true,
    description:
      "Schedule a toolbox talk or a meeting. Everyone assigned to the project is added to the attendance list.",
    input_schema: {
      type: "object",
      properties: {
        project_id: pid,
        kind: {
          type: "string",
          enum: [
            "Toolbox talk",
            "Pre-start meeting",
            "WHS committee",
            "Coordination meeting",
          ],
        },
        topic: str("Topic or subject."),
        date: iso("Date."),
        presenter: str("Who runs it."),
        notes: str("Key points or agenda."),
        template: str("Optional: the name or id of a published template of that type from list_forms. Defaults to the default template."),
      },
      required: ["project_id", "topic", "date"],
    },
  },
  {
    name: "log_defect",
    write: true,
    description:
      "Log a defect with a priority, location and who should fix it.",
    input_schema: {
      type: "object",
      properties: {
        project_id: pid,
        title: str("Short title."),
        description: str("What is wrong."),
        location: str("Where on site."),
        priority: {
          type: "string",
          enum: ["Low", "Medium", "High", "Critical"],
        },
        assignee: str("A subcontractor or person responsible."),
        due: iso("Due date."),
      },
      required: [
        "project_id",
        "title",
        "description",
        "location",
        "priority",
        "assignee",
        "due",
      ],
    },
  },
  {
    name: "set_defect_status",
    write: true,
    description: "Move a defect to another stage.",
    input_schema: {
      type: "object",
      properties: {
        defect_id: str("Id from list_defects."),
        status: {
          type: "string",
          enum: ["Open", "In progress", "Ready to inspect", "Closed"],
        },
      },
      required: ["defect_id", "status"],
    },
  },
  {
    name: "raise_rfi",
    write: true,
    description: "Raise a request for information.",
    input_schema: {
      type: "object",
      properties: {
        project_id: pid,
        subject: str("Subject."),
        question: str("The question."),
        to: str("Who it is directed to, for example Structural engineer."),
        due: iso("Answer needed by."),
      },
      required: ["project_id", "subject", "question", "to", "due"],
    },
  },
  {
    name: "add_diary_entry",
    write: true,
    description:
      "Write a site diary entry. Attendance is taken from who is signed on at the gate right now.",
    input_schema: {
      type: "object",
      properties: {
        project_id: pid,
        date: iso("Date. Defaults to today."),
        weather: {
          type: "string",
          enum: ["Fine", "Overcast", "Rain", "Storm", "Hot", "Windy"],
        },
        summary: str("One line summary of the day."),
        work_done: str("Work completed."),
        delays: str("Delays, if any."),
        safety_notes: str("Safety notes, if any."),
      },
      required: ["project_id", "summary", "work_done"],
    },
  },
  {
    name: "post_notice",
    write: true,
    description:
      "Post a site notice or safety alert for the crew. Use project_id all for the whole business.",
    input_schema: {
      type: "object",
      properties: {
        project_id: str("Project id from list_projects, or all."),
        title: str("Title."),
        body: str("The message."),
        priority: {
          type: "string",
          enum: ["Info", "Important", "Safety alert"],
        },
      },
      required: ["project_id", "title", "body", "priority"],
    },
  },
  {
    name: "sign_on_worker",
    write: true,
    description:
      "Sign a worker on at a project gate. Refused if they are not inducted to the project or have an expired ticket.",
    input_schema: {
      type: "object",
      properties: { project_id: pid, worker_id: str("Id from list_workers.") },
      required: ["project_id", "worker_id"],
    },
  },
  {
    name: "sign_off_worker",
    write: true,
    description: "Sign a worker off at a project gate.",
    input_schema: {
      type: "object",
      properties: { project_id: pid, worker_id: str("Id from list_workers.") },
      required: ["project_id", "worker_id"],
    },
  },
  {
    name: "add_programme_task",
    write: true,
    description: "Add a task to the project programme.",
    input_schema: {
      type: "object",
      properties: {
        project_id: pid,
        name: str("Task name."),
        trade: str("Trade, for example Concrete."),
        start: iso("Start date."),
        end: iso("Finish date."),
        needs_swms: {
          type: "boolean",
          description:
            "True for high risk work that needs a signed SWMS before it starts.",
        },
      },
      required: ["project_id", "name", "trade", "start", "end"],
    },
  },
  {
    name: "sign_in_visitor",
    write: true,
    description: "Sign a visitor in to a project.",
    input_schema: {
      type: "object",
      properties: {
        project_id: pid,
        name: str("Visitor's full name."),
        company: str("Their company."),
        purpose: str("Purpose of the visit."),
        host: str("Host on site."),
        inducted: {
          type: "boolean",
          description: "Whether they have had a visitor induction.",
        },
      },
      required: ["project_id", "name", "company", "purpose", "host"],
    },
  },
  {
    name: "request_permit",
    write: true,
    description:
      "Request a permit to work. It is created as Requested with its safety checks unticked. Only a person can tick the checks and approve it.",
    input_schema: {
      type: "object",
      properties: {
        project_id: pid,
        kind: {
          type: "string",
          enum: [
            "Hot work",
            "Confined space",
            "Excavation",
            "Working at height",
            "Electrical isolation",
            "Crane lift",
            "Demolition",
          ],
        },
        title: str("The work to be done."),
        location: str("Where."),
        issued_to: str("Person doing the work."),
        from: iso("Valid from."),
        until: iso("Valid until."),
      },
      required: [
        "project_id",
        "kind",
        "title",
        "location",
        "issued_to",
        "from",
        "until",
      ],
    },
  },
  {
    name: "start_inspection",
    write: true,
    description:
      "Start an inspection from a checklist (see list_forms for the published checklists). The checklist is created blank for a person to complete on site: you cannot record results.",
    input_schema: {
      type: "object",
      properties: {
        project_id: pid,
        kind: str(
          "Checklist name: Daily site walk, Scaffold inspection, Plant and equipment, Electrical and leads, Excavation, or a custom checklist name.",
        ),
        inspector: str("Who will carry it out."),
      },
      required: ["project_id", "kind", "inspector"],
    },
  },
  {
    name: "list_forms",
    write: false,
    description:
      "List the forms, inspection checklists and pre-start, toolbox talk and meeting templates the business has built, with id, type, status (draft, published or archived), version, number of questions and whether it was machine-made. Use it to find a form before starting it, or to see what exists before drafting a new one.",
    input_schema: {
      type: "object",
      properties: {
        type: {
          type: "string",
          enum: ["Form", "Inspection checklist", "Pre-start meeting", "Toolbox talk", "WHS committee", "Coordination meeting"],
        },
        status: { type: "string", enum: ["draft", "published", "archived"] },
      },
    },
  },
  {
    name: "draft_form",
    write: true,
    description:
      "Draft a new form, inspection checklist, or pre-start, toolbox talk or meeting template from what the user describes or pastes (you cannot open uploaded files in this chat; for a file, open the Forms page with show_screen and tell them to use Import a form). You write the questions yourself, in sections, with the right kind of answer for each. It is saved as a DRAFT only: a person must open it in the builder, check it and publish it, and until then nobody can use it. You cannot publish. Keep the original wording of any source text, never invent a requirement, and do not claim a form meets any regulation or scheme.",
    input_schema: {
      type: "object",
      properties: {
        type: {
          type: "string",
          enum: ["Form", "Inspection checklist", "Pre-start meeting", "Toolbox talk", "WHS committee", "Coordination meeting"],
          description: "What it is. An inspection checklist is pass, fail or N/A items; a failed one raises a corrective action.",
        },
        name: str("The form's title."),
        category: str("Optional group, such as Safety, Plant, Quality or Environment. Not used for meeting templates."),
        description: str("One line on what it is for."),
        sections: {
          type: "array",
          description: "Sections in order, each with its questions.",
          items: {
            type: "object",
            properties: {
              title: str("Section title."),
              fields: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    label: str("The question or instruction wording."),
                    type: {
                      type: "string",
                      enum: ["tick", "passfail", "yesno", "text", "number", "date", "time", "choice", "multichoice", "photo", "signature", "heading", "table"],
                      description: "tick: a box to confirm. passfail: pass, fail or N/A. yesno: yes, no or N/A. text: written answer. number: a count or measurement (give unit). choice or multichoice: pick from options. photo. signature. heading: printed instruction text (put it in help). table: rows the person adds (give columns).",
                    },
                    required: { type: "boolean", description: "True for checks and details that must be completed; false for comments and instructions." },
                    options: { type: "array", items: { type: "string" }, description: "The answers for choice or multichoice." },
                    columns: {
                      type: "array",
                      description: "The columns of a table.",
                      items: { type: "object", properties: { label: str("Column heading."), type: { type: "string", enum: ["text", "number", "date", "choice", "yesno"] } }, required: ["label", "type"] },
                    },
                    help: str("Hint under a question, or the instruction text of a heading."),
                    unit: str("Unit for a number, such as kg or km/h."),
                  },
                  required: ["label", "type"],
                },
              },
            },
            required: ["title", "fields"],
          },
        },
      },
      required: ["type", "name", "sections"],
    },
  },
  {
    name: "start_form",
    write: true,
    description:
      "Put a published form to a project: start a blank, in-progress copy for a person to complete on site. You cannot record answers or complete it. For an inspection use start_inspection, and for a toolbox talk or meeting use schedule_talk. A draft or archived form cannot be started.",
    input_schema: {
      type: "object",
      properties: {
        project_id: pid,
        form: str("The form's id or exact name from list_forms (type Form)."),
        title: str("Optional title for this one, such as 'Pre-pour, level 2 slab'. Defaults to the form's name."),
        location: str("Where on site, if known."),
      },
      required: ["project_id", "form"],
    },
  },
  /* ---------- the wider platform ---------- */
  {
    name: "get_project",
    write: false,
    description:
      "Everything on file for one project: address, client, team, programme, approvals, insurance, emergency set-up, known hazards, high-risk work, and a checklist of what is still missing from its project file. Use it before updating a project or when asked what is missing.",
    input_schema: {
      type: "object",
      properties: { project_id: pid },
      required: ["project_id"],
    },
  },
  {
    name: "list_waste_loads",
    write: false,
    description:
      "Loads of construction and demolition waste recorded in Environment and waste: material, tonnes, destination, facility, status, and whether each load passed its lawful-disposal checks, with the reason when it did not. Also the facilities on record. Empty or unavailable when the module is switched off.",
    input_schema: { type: "object", properties: { project_id: str("Only this project.") } },
  },
  {
    name: "create_project",
    write: true,
    description:
      "Create a new project. Give as much as you know: the more that is on file at the start, the better. You cannot close or delete a project. Only an Owner or Admin can create one.",
    input_schema: {
      type: "object",
      properties: {
        name: str("Project name, for example 22 Pine Court."),
        address: str("Street address."),
        suburb: str("Suburb."),
        state: str("State: NSW, VIC, QLD, WA, SA, TAS, ACT or NT."),
        postcode: str("Four-digit postcode."),
        client: str("Client name."),
        manager: str("Site manager."),
        stage: str("Current stage, for example Excavation."),
        status: { type: "string", enum: ["Starting", "Live", "Handover", "Complete"], description: "Defaults to Starting." },
        start: iso("Start date."),
        project_type: str("For example New house, Multi-unit residential, Commercial fit-out, Demolition."),
        scope: str("Scope of work in a sentence or two."),
      },
      required: ["name", "address", "client", "manager"],
    },
  },
  {
    name: "update_project",
    write: true,
    description:
      "Update details on a project that is open: stage, status, team, dates, working hours, emergency set-up, hazards and notes. Only the fields you give are changed. You cannot close, reopen or delete a project.",
    input_schema: {
      type: "object",
      properties: {
        project_id: pid,
        stage: str("Current stage."),
        status: { type: "string", enum: ["Starting", "Live", "Handover", "Complete"] },
        client: str("Client name."),
        manager: str("Site manager."),
        supervisor: str("Site supervisor or foreman."),
        safety_officer: str("Safety officer or WHS representative."),
        planned_end: iso("Planned completion date."),
        working_hours: str("Approved working hours."),
        assembly_point: str("Emergency assembly point."),
        hospital: str("Nearest hospital."),
        emergency_contact: str("Emergency contact on site."),
        hazards: str("Known site hazards."),
        site_rules: str("Site rules."),
        scope: str("Scope of work."),
        notes: str("Other notes."),
      },
      required: ["project_id"],
    },
  },
  {
    name: "add_subcontractor",
    write: true,
    description:
      "Add a subcontractor to the business. This only adds them: you cannot approve them, mark their prequalification or record their insurances. Invite them to a project with invite_subcontractor_to_project.",
    input_schema: {
      type: "object",
      properties: {
        name: str("Business name."),
        trade: str("Trade, for example Scaffolding, Electrical."),
        contact: str("Contact person."),
        phone: str("Phone."),
        email: str("Email they will sign up with."),
      },
      required: ["name", "trade", "contact", "phone"],
    },
  },
  {
    name: "invite_subcontractor_to_project",
    write: true,
    description: "Invite a subcontractor to work on a project. They accept it themselves from their portal.",
    input_schema: {
      type: "object",
      properties: { subcontractor_id: str("Subcontractor id from list_subcontractors."), project_id: pid },
      required: ["subcontractor_id", "project_id"],
    },
  },
  {
    name: "add_worker",
    write: true,
    description:
      "Add a worker. You cannot record their tickets or licences or induct them: those are checked by a person.",
    input_schema: {
      type: "object",
      properties: {
        name: str("Full name."),
        role: str("Role or trade."),
        company: str('"own" for the business\'s own employee, or a subcontractor id from list_subcontractors.'),
        phone: str("Phone."),
        project_ids: { type: "array", items: { type: "string" }, description: "Project ids to assign them to." },
      },
      required: ["name", "role", "company", "phone"],
    },
  },
  {
    name: "add_chemical",
    write: true,
    description:
      "Add a hazardous chemical to a project's register. Say whether a safety data sheet is on file; you cannot attach one.",
    input_schema: {
      type: "object",
      properties: {
        project_id: pid,
        name: str("Product name."),
        supplier: str("Supplier."),
        hazard: { type: "string", enum: ["Flammable liquid", "Compressed gas", "Corrosive", "Toxic", "Skin irritant", "Oxidiser", "Asbestos-containing material", "Other"] },
        quantity: str("Quantity on site, for example 4 x 20 L."),
        location: str("Where it is kept."),
        has_sds: { type: "boolean", description: "Whether a safety data sheet is on file." },
        controls: str("Controls: storage, ventilation, PPE, spill kit."),
      },
      required: ["project_id", "name", "supplier", "hazard", "quantity", "location", "has_sds"],
    },
  },
  {
    name: "advance_incident",
    write: true,
    description:
      "Move an incident forward in its workflow to Investigating or Corrective actions. You cannot close an incident or decide whether it is notifiable.",
    input_schema: {
      type: "object",
      properties: {
        incident_id: str("Incident id from list_incidents."),
        status: { type: "string", enum: ["Investigating", "Corrective actions"] },
      },
      required: ["incident_id", "status"],
    },
  },
  {
    name: "capture_waste_load",
    write: true,
    description:
      "Record a load of construction or demolition waste in Environment and waste. It is saved as a record to be checked: you cannot confirm its waste class, record EPA tracking or verify it. Fails if the module is switched off.",
    input_schema: {
      type: "object",
      properties: {
        project_id: pid,
        material: str("Material, for example Concrete, Brick, Mixed construction and demolition, Plasterboard, Metals, Asbestos-containing material."),
        quantity: { type: "number", description: "How much." },
        unit: { type: "string", enum: ["t", "m3", "bin"], description: "Tonnes, cubic metres, or number of bins." },
        bin_m3: { type: "number", description: "Cubic metres per bin, when the unit is bin." },
        weighbridge: { type: "boolean", description: "True when the weight is from a weighbridge ticket." },
        destination: { type: "string", enum: ["Landfill", "Recycler", "Reuse on site", "Reuse off site", "Transfer station"] },
        facility: str("Name of the receiving facility, as on record."),
        carrier: str("Name of the subcontractor who carted it, or empty for the business's own vehicles."),
        ticket_no: str("Docket or ticket number."),
        date: iso("Date of the load. Defaults to today."),
        cost: { type: "number", description: "Disposal cost in dollars." },
      },
      required: ["project_id", "material", "quantity", "unit", "destination"],
    },
  },
];

export const toolByName = (n: string) => AGENT_TOOLS.find((t) => t.name === n);
