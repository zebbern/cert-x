function safe(value, fallback = "") {
    const normalized = String(value ?? "").trim()
    return normalized || fallback
}

// A report reader needs the effect, not the whole page; the JSON export keeps full bodies.
const DRAFT_BODY_LIMIT = 8000

function draftBody(value) {
    const text = String(value ?? "")
    return text.length > DRAFT_BODY_LIMIT ? `${text.slice(0, DRAFT_BODY_LIMIT)}\n[truncated ${text.length - DRAFT_BODY_LIMIT} characters; full body in the JSON export]` : text
}

function headerLines(headers = []) {
    return (Array.isArray(headers) ? headers : []).filter(header => header?.name).map(header => `- \`${header.name}: ${header.value}\``)
}

function sessionLabel(session = {}, fallback = "session") {
    return safe(session?.label, fallback)
}

export class ReportDraftBuilder {
    build({ evidencePackage = null } = {}) {
        const evidence = evidencePackage && typeof evidencePackage === "object" ? evidencePackage : {}
        if (evidence.kind === "candidate") {
            const title = safe(evidence.title, "Security investigation candidate")
            const summary = safe(evidence.summary, "A scanner candidate requires investigation.")
            const actualResult = "This package retains the scanner candidate and supplied investigation evidence. The report generator does not independently verify reproduction or impact."
            const reproductionSteps = Array.isArray(evidence.reproductionSteps) ? evidence.reproductionSteps : []
            return { title, summary, affectedRoute: evidence.routeKey || null, actualResult, impact: "Unconfirmed", reproductionSteps,
                markdown: [`# ${title}`, "", "## Summary", summary, "", "## Evidence", actualResult, `Source scan: ${evidence.scanId || "unknown"}`, `Candidate: ${evidence.candidateId || "unknown"}`, "", "## Investigation steps", ...reproductionSteps.map((step,index) => `${index + 1}. ${step}`), "", "## Notes", safe(evidence.notes, "No additional investigation notes.")].join("\n") }
        }
        if (evidence.kind === "finding") {
            const title = safe(evidence.title, "Finding proven by replay")
            const summary = safe(evidence.summary, "A finding proven by replay.")
            const reproductionSteps = Array.isArray(evidence.reproductionSteps) ? evidence.reproductionSteps : []
            const steps = Array.isArray(evidence.steps) ? evidence.steps : []
            const controls = Array.isArray(evidence.controls) ? evidence.controls : []
            const exchange = (heading, step) => {
                const request = step?.request || {}
                const response = step?.response || {}
                // The engine keeps a request body as {contentType, text}.
                const requestBody = typeof request.body === "string" ? request.body : request.body?.text
                return [
                    heading,
                    "",
                    "Request",
                    ...headerLines(request.headers),
                    ...(requestBody ? ["", "Body", "````", draftBody(requestBody), "````"] : []),
                    "",
                    `Response: ${safe(response.statusLine, "no response")}`,
                    ...headerLines(response.headers),
                    ...(response.body ? ["", "Body", "````", draftBody(response.body), "````"] : []),
                    ""
                ]
            }
            const evidenceBlocks = [
                ...steps.flatMap((step, index) => exchange(`### ${index + 1}. \`${safe(step?.request?.method, "GET")} ${safe(step?.request?.url)}\``, step)),
                ...(controls.length ? ["### Control replays without the attack input", ""] : []),
                ...controls.flatMap((step, index) => exchange(`#### Control ${index + 1}. \`${safe(step?.request?.method, "GET")} ${safe(step?.request?.url)}\``, step))
            ]
            const verification = evidence.verification && typeof evidence.verification === "object" ? evidence.verification : { status: "unverified", checks: [] }
            const verificationLine = {
                verified: "Verified: a proving replay shows the effect and every control replay without the attack input does not.",
                refuted: "Refuted: a verification check failed, so this package does not prove the finding.",
                unverified: "Unverified: no control replay without the attack input was supplied."
            }[verification.status] || "Unverified: no control replay without the attack input was supplied."
            const verificationChecks = (Array.isArray(verification.checks) ? verification.checks : []).map(check => `- ${check?.passed ? "passed" : "FAILED"} ${safe(check?.name, "check")}: ${safe(check?.detail)}`)
            const markdown = [
                `# ${title}`,
                "",
                "## Summary",
                summary,
                "",
                "## Verification",
                verificationLine,
                ...verificationChecks,
                "",
                "## Affected route",
                `- \`${safe(evidence.routeKey, "unknown route")}\``,
                "",
                "## Reproduction steps",
                ...reproductionSteps.map((step, index) => `${index + 1}. ${step}`),
                "",
                "## Replay script",
                "```sh",
                safe(evidence.replayScript, "curl <request>"),
                "```",
                "",
                "## Evidence",
                ...evidenceBlocks,
                "## Counterevidence",
                safe(evidence.counterevidence, "No counterevidence was stated."),
                "",
                "## Confidence",
                safe(evidence.confidence, "unrated") + (evidence.confidenceRationale ? `: ${safe(evidence.confidenceRationale)}` : ""),
                ...(evidence.severityChangeConditions ? ["", "Severity would change if: " + safe(evidence.severityChangeConditions)] : []),
                "",
                "## Notes",
                safe(evidence.notes, "No additional investigation notes.")
            ].join("\n")
            return { title, summary, affectedRoute: evidence.routeKey || null, invariant: evidence.invariant || null, actualResult: summary,
                verification, counterevidence: safe(evidence.counterevidence), confidence: safe(evidence.confidence),
                reproductionSteps, replayScript: safe(evidence.replayScript), markdown }
        }
        const diff = evidence?.diff && typeof evidence.diff === "object" ? evidence.diff : {}
        const result = diff?.result && typeof diff.result === "object" ? diff.result : {}
        const routeKey = safe(evidence?.routeKey, "unknown route")
        const title = safe(evidence?.title, `${safe(result?.category, "Bug bounty")} on ${routeKey}`)
        const summary = safe(evidence?.summary, safe(result?.summary, "Behavior changes between compared sessions."))
        const baselineLabel = sessionLabel(evidence?.sessions?.baseline, "baseline")
        const comparisonLabel = sessionLabel(evidence?.sessions?.comparison, "comparison")
        const expectedResult = `${baselineLabel} and ${comparisonLabel} should receive equivalent access and data exposure unless explicitly authorized otherwise.`
        const actualResult = safe(result?.summary, "Compared sessions returned materially different results.")
        const impact = result?.category === "OBJECT_ACCESS_DELTA"
            ? "An attacker may access or influence a different object than intended by changing the target identifier."
            : (result?.category === "ACCESS_CONTROL_DELTA"
                ? "An attacker may gain a different access outcome by replaying the same request under a different session."
                : "The compared responses suggest a role, tenant, or authorization boundary weakness that warrants validation.")
        const reproductionSteps = Array.isArray(evidence?.reproductionSteps) ? evidence.reproductionSteps : []
        const markdown = [
            `# ${title}`,
            "",
            "## Summary",
            summary,
            "",
            "## Affected Route",
            `- \`${routeKey}\``,
            "",
            "## Sessions",
            `- Baseline: ${baselineLabel}`,
            `- Comparison: ${comparisonLabel}`,
            "",
            "## Reproduction Steps",
            ...(reproductionSteps.length
                ? reproductionSteps.map((step, index) => `${index + 1}. ${step}`)
                : ["1. Replay the same candidate request across the two chosen sessions.", "2. Compare the returned responses."]),
            "",
            "## Actual Result",
            actualResult,
            "",
            "## Expected Result",
            expectedResult,
            "",
            "## Impact",
            impact
        ].join("\n")

        return {
            title,
            summary,
            affectedRoute: routeKey,
            actualResult,
            expectedResult,
            impact,
            sessions: {
                baseline: baselineLabel,
                comparison: comparisonLabel
            },
            reproductionSteps,
            markdown
        }
    }
}

export default ReportDraftBuilder
