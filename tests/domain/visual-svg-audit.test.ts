import { describe, it, expect } from "vitest";
import { loadVisualTrack, VISUAL_TRACK_CATALOG } from "../../src/domain/visual-syllabus/catalog";

describe("All 13 Visual Courses SVG/Card Bounds Audit", () => {
  it("reports max text lengths across every primitive in all 430 lessons", async () => {
    const maxStats = {
      algoChainLabel: { len: 0, sample: "" },
      algoChainBadge: { len: 0, sample: "" },
      algoChainNext: { len: 0, sample: "" },
      algoCellVal: { len: 0, sample: "" },
      algoCellPtr: { len: 0, sample: "" },
      algoBarLabel: { len: 0, sample: "" },
      algoBarUnit: { len: 0, sample: "" },
      algoBucketKey: { len: 0, sample: "" },
      algoBucketVal: { len: 0, sample: "" },
      algoGraphLabel: { len: 0, sample: "" },
      algoGraphDist: { len: 0, sample: "" },
      algoMatrixRow: { len: 0, sample: "" },
      algoMatrixVal: { len: 0, sample: "" },
      algoBitsLabel: { len: 0, sample: "" },
      sysNodeLabel: { len: 0, sample: "" },
      sysNodeSub: { len: 0, sample: "" },
      sysNodePill: { len: 0, sample: "" },
      sysPacketLabel: { len: 0, sample: "" },
      appliedStageLabel: { len: 0, sample: "" },
      appliedStageBadge: { len: 0, sample: "" },
      appliedStageSub: { len: 0, sample: "" },
      sqlBtreeLabel: { len: 0, sample: "" },
    };

    const bump = (key: keyof typeof maxStats, val: unknown, loc: string) => {
      const s = String(val ?? "");
      if (s.length > maxStats[key].len) {
        maxStats[key] = { len: s.length, sample: `${loc} => "${s}"` };
      }
    };

    for (const meta of VISUAL_TRACK_CATALOG) {
      const track = await loadVisualTrack(meta.id);
      for (const mod of track.modules) {
        for (const lesson of mod.lessons) {
          for (let si = 0; si < lesson.steps.length; si++) {
            const loc = `${meta.id}/${lesson.id}/s${si + 1}`;
            const step = lesson.steps[si] as Record<string, any>;
            if (lesson.kind === "algo") {
              for (const n of step.nodes ?? []) {
                bump("algoChainLabel", n.label, loc);
                bump("algoChainBadge", n.badge, loc);
                bump("algoChainNext", n.next, loc);
              }
              for (const c of step.cells ?? []) {
                bump("algoCellVal", c.val, loc);
                bump("algoCellPtr", c.pointer, loc);
              }
              for (const b of step.bars ?? []) {
                bump("algoBarLabel", b.label, loc);
                bump("algoBarUnit", b.unitLabel, loc);
              }
              for (const bk of step.buckets ?? []) {
                bump("algoBucketKey", bk.key, loc);
                bump("algoBucketVal", bk.val, loc);
              }
              for (const gn of step.graphNodes ?? []) {
                bump("algoGraphLabel", gn.label ?? gn.id, loc);
                bump("algoGraphDist", gn.dist, loc);
              }
              if (step.matrix) {
                for (const r of step.matrix.rowLabels ?? []) bump("algoMatrixRow", r, loc);
                for (const row of step.matrix.rows ?? []) {
                  for (const mc of row) bump("algoMatrixVal", mc.val, loc);
                }
              }
              if (step.bits) {
                bump("algoBitsLabel", step.bits.label, loc);
              }
            } else if (lesson.kind === "sysdesign") {
              for (const n of step.nodes ?? []) {
                bump("sysNodeLabel", n.label, loc);
                bump("sysNodeSub", n.sub, loc);
                bump("sysNodePill", n.loadPill, loc);
              }
              for (const p of step.packets ?? []) {
                bump("sysPacketLabel", p.label, loc);
              }
            } else if (lesson.kind === "applied") {
              for (const st of step.stages ?? []) {
                bump("appliedStageLabel", st.label, loc);
                bump("appliedStageBadge", st.badge, loc);
                bump("appliedStageSub", st.sub, loc);
              }
            } else if (lesson.kind === "sql" && step.btree) {
              bump("sqlBtreeLabel", step.btree.root, loc);
              for (const i of step.btree.internals ?? []) bump("sqlBtreeLabel", i.label, loc);
              for (const l of step.btree.leaves ?? []) bump("sqlBtreeLabel", l.label, loc);
            }
          }
        }
      }
    }

    console.log("AUDIT_STATS:", JSON.stringify(maxStats, null, 2));
    expect(VISUAL_TRACK_CATALOG.length).toBe(13);
  });
});
