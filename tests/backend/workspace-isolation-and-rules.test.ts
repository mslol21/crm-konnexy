import { describe, expect, it } from "vitest";
import { DEMO_COMPANIES, DEMO_PROFILES, DEMO_WORKSPACE } from "@/contracts";
import { DemoMemoryCrmRepository } from "@/server/repositories/demo-memory-crm-repository";
import { runCompanyAnalysis } from "@/server/ai/analysis-service";

const OTHER_WORKSPACE_ID = "99999999-9999-4999-8999-999999999999";

describe("Workspace Isolation, Concurrency, and Business Rules", () => {
  it("isolates entities across workspaces (404 on cross-workspace read/update/link)", async () => {
    const repo = new DemoMemoryCrmRepository();
    const demoCompanyId = DEMO_COMPANIES[0].id;
    const demoProfileId = DEMO_PROFILES[0].id;

    // Cross-workspace read returns null
    expect(await repo.getCompanyById(OTHER_WORKSPACE_ID, demoCompanyId)).toBeNull();
    expect(await repo.getProfileById(OTHER_WORKSPACE_ID, demoProfileId)).toBeNull();

    // Cross-workspace update throws 404
    await expect(
      repo.updateCompany(OTHER_WORKSPACE_ID, demoCompanyId, {
        version: 1,
        name: "Hijacked",
      })
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });

    // Cross-workspace deal creation referencing company in another workspace throws 404
    await expect(
      repo.createDeal(OTHER_WORKSPACE_ID, {
        companyId: demoCompanyId,
        service: "Consultoria",
        stage: "researched",
      })
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
  });

  it("enforces optimistic concurrency version checks (409 CONFLICT) on Company and Deal", async () => {
    const repo = new DemoMemoryCrmRepository();
    const { company } = await repo.createCompany(DEMO_WORKSPACE.id, {
      name: "Clínica Alpha",
      segment: "Saúde",
      city: "Curitiba",
      notes: "",
      allowDuplicateCreation: false,
    });

    const updated = await repo.updateCompany(DEMO_WORKSPACE.id, company.id, {
      version: 1,
      city: "Florianópolis",
    });
    expect(updated.version).toBe(2);

    // Stale version 1 must fail with 409 CONFLICT
    await expect(
      repo.updateCompany(DEMO_WORKSPACE.id, company.id, {
        version: 1,
        city: "Porto Alegre",
      })
    ).rejects.toMatchObject({ status: 409, code: "CONFLICT" });

    const deal = await repo.createDeal(DEMO_WORKSPACE.id, {
      companyId: company.id,
      service: "Landing Page",
      estimatedValueCents: 300000,
      stage: "researched",
    });

    const updatedDeal = await repo.updateDeal(DEMO_WORKSPACE.id, deal.id, {
      version: 1,
      stage: "contacted",
    });
    expect(updatedDeal.version).toBe(2);

    await expect(
      repo.updateDeal(DEMO_WORKSPACE.id, deal.id, {
        version: 1,
        stage: "replied",
      })
    ).rejects.toMatchObject({ status: 409, code: "CONFLICT" });
  });

  it("applies deal stage transition rules (qualified, won, lost) and creates Activities", async () => {
    const repo = new DemoMemoryCrmRepository();
    const { company } = await repo.createCompany(DEMO_WORKSPACE.id, {
      name: "Studio Beta",
      segment: "Arquitetura",
      city: "Belo Horizonte",
      notes: "",
      allowDuplicateCreation: false,
    });

    const deal = await repo.createDeal(DEMO_WORKSPACE.id, {
      companyId: company.id,
      service: "CRM + Site",
      estimatedValueCents: 500000,
      stage: "replied",
    });

    const qualified = await repo.updateDeal(DEMO_WORKSPACE.id, deal.id, {
      version: 1,
      stage: "qualified",
      confirmedNeedNote: "Confirmou interesse em automatizar agendamentos no Q1.",
    });
    expect(qualified.stage).toBe("qualified");

    const won = await repo.updateDeal(DEMO_WORKSPACE.id, deal.id, {
      version: 2,
      stage: "won",
      agreedValueCents: 650000,
    });
    expect(won.stage).toBe("won");
    expect(won.estimatedValueCents).toBe(650000);

    const deal2 = await repo.createDeal(DEMO_WORKSPACE.id, {
      companyId: company.id,
      service: "Automação",
      estimatedValueCents: 200000,
      stage: "replied",
    });
    const lost = await repo.updateDeal(DEMO_WORKSPACE.id, deal2.id, {
      version: 1,
      stage: "lost",
      lostReason: "Optou por solução interna.",
    });
    expect(lost.stage).toBe("lost");
    expect(lost.lostReason).toBe("Optou por solução interna.");

    const activities = await repo.listActivities(DEMO_WORKSPACE.id, {
      companyId: company.id,
      page: 1,
      pageSize: 20,
    });
    const kinds = activities.data.map((a) => a.kind);
    expect(kinds).toContain("qualification_confirmed");
    expect(kinds).toContain("deal_won");
    expect(kinds).toContain("deal_lost");
  });

  it("logs opt_out_requested on doNotContact=true and blocks AI outreach draft", async () => {
    const repo = new DemoMemoryCrmRepository();
    const companyId = DEMO_COMPANIES[0].id;
    const profileId = DEMO_PROFILES[0].id;

    const evidence = await repo.createEvidence(DEMO_WORKSPACE.id, companyId, {
      sourceUrl: "https://sorriso-demo.example.com",
      excerpt: "Site sem agendamento online.",
      kind: "website",
    });

    const updated = await repo.updateCompany(DEMO_WORKSPACE.id, companyId, {
      version: 1,
      doNotContact: true,
      doNotContactReason: "Solicitou remoção da lista por e-mail.",
    });
    expect(updated.doNotContact).toBe(true);

    const activities = await repo.listActivities(DEMO_WORKSPACE.id, {
      companyId,
      kind: "opt_out_requested",
      page: 1,
      pageSize: 10,
    });
    expect(activities.total).toBe(1);

    await expect(
      runCompanyAnalysis(repo, DEMO_WORKSPACE.id, companyId, {
        prospectingProfileId: profileId,
        evidenceIds: [evidence.id],
        idempotencyKey: "idem-key-do-not-contact-1234",
        prepareOutreachDraft: true,
      })
    ).rejects.toMatchObject({
      status: 422,
      code: "DO_NOT_CONTACT",
    });
  });
});
