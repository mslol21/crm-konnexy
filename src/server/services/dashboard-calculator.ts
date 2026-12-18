import {
  DEAL_STAGES,
  type DashboardDto,
  type Deal,
  type DealStage,
  type Task,
} from "@/contracts";

const STAGE_ORDER: Record<DealStage, number> = {
  researched: 0,
  contacted: 1,
  replied: 2,
  qualified: 3,
  proposal: 4,
  won: 5,
  lost: 6,
};

function calcPercentage(numerator: number, denominator: number): number | null {
  if (denominator <= 0) return null;
  return Math.round((numerator / denominator) * 1000) / 10;
}

export function computeDashboardDto(params: {
  periodDays: number;
  now?: Date;
  totalCompaniesActive: number;
  deals: Pick<Deal, "stage" | "estimatedValueCents" | "createdAt" | "updatedAt">[];
  tasks: Pick<Task, "status" | "dueAt">[];
}): DashboardDto {
  const now = params.now ?? new Date();
  const periodEnd = now.toISOString();
  const periodStartDate = new Date(now.getTime() - params.periodDays * 24 * 60 * 60 * 1000);
  const periodStart = periodStartDate.toISOString();

  const buckets = new Map<DealStage, { count: number; totalEstimatedValueCents: number }>();
  for (const stage of DEAL_STAGES) {
    buckets.set(stage, { count: 0, totalEstimatedValueCents: 0 });
  }

  let proposalsCount = 0;
  let proposalsValueCents = 0;
  let wonDealsCount = 0;
  let wonValueCents = 0;

  for (const deal of params.deals) {
    const bucket = buckets.get(deal.stage)!;
    bucket.count += 1;
    bucket.totalEstimatedValueCents += deal.estimatedValueCents ?? 0;

    if (deal.stage === "proposal") {
      proposalsCount += 1;
      proposalsValueCents += deal.estimatedValueCents ?? 0;
    } else if (deal.stage === "won") {
      wonDealsCount += 1;
      wonValueCents += deal.estimatedValueCents ?? 0;
    }
  }

  let pendingTasksCount = 0;
  let overdueTasksCount = 0;
  const nowMs = now.getTime();
  for (const task of params.tasks) {
    if (task.status === "pending") {
      pendingTasksCount += 1;
      if (new Date(task.dueAt).getTime() < nowMs) {
        overdueTasksCount += 1;
      }
    }
  }

  const periodDeals = params.deals.filter((d) => {
    const updatedMs = new Date(d.updatedAt).getTime();
    const createdMs = new Date(d.createdAt).getTime();
    return updatedMs >= periodStartDate.getTime() || createdMs >= periodStartDate.getTime();
  });

  const contactedDenom = periodDeals.filter(
    (d) => STAGE_ORDER[d.stage] >= STAGE_ORDER.contacted && d.stage !== "lost"
  ).length + periodDeals.filter((d) => d.stage === "lost").length;
  const repliedNum = periodDeals.filter(
    (d) => STAGE_ORDER[d.stage] >= STAGE_ORDER.replied && d.stage !== "lost"
  ).length;

  const repliedDenom = repliedNum;
  const qualifiedNum = periodDeals.filter(
    (d) => STAGE_ORDER[d.stage] >= STAGE_ORDER.qualified && d.stage !== "lost"
  ).length;

  const proposalDenom = periodDeals.filter(
    (d) => d.stage === "proposal" || d.stage === "won"
  ).length;
  const wonNum = periodDeals.filter((d) => d.stage === "won").length;

  const isEmpty =
    params.totalCompaniesActive === 0 &&
    params.deals.length === 0 &&
    params.tasks.length === 0;

  return {
    periodDays: params.periodDays,
    periodStart,
    periodEnd,
    isEmpty,
    totalCompaniesActive: params.totalCompaniesActive,
    dealsByStage: DEAL_STAGES.map((stage) => ({
      stage,
      count: buckets.get(stage)!.count,
      totalEstimatedValueCents: buckets.get(stage)!.totalEstimatedValueCents,
    })),
    overdueTasksCount,
    pendingTasksCount,
    proposalsCount,
    proposalsValueCents,
    wonDealsCount,
    wonValueCents,
    valueDisclaimer:
      "Valores ganhos refletem exclusivamente valores registrados nas negociações do CRM, não recebimentos bancários.",
    rates: {
      contactToReply: {
        label: "Contato -> Resposta",
        definition:
          "Negociações que avançaram para Respondeu ou além / Negociações contatadas no período",
        numerator: repliedNum,
        denominator: contactedDenom,
        percentage: calcPercentage(repliedNum, contactedDenom),
        periodStart,
        periodEnd,
      },
      replyToQualified: {
        label: "Resposta -> Qualificado",
        definition:
          "Negociações qualificadas ou além / Negociações que responderam no período",
        numerator: qualifiedNum,
        denominator: repliedDenom,
        percentage: calcPercentage(qualifiedNum, repliedDenom),
        periodStart,
        periodEnd,
      },
      proposalToWon: {
        label: "Proposta -> Ganho",
        definition:
          "Negociações ganhas / Negociações que chegaram a Proposta no período",
        numerator: wonNum,
        denominator: proposalDenom,
        percentage: calcPercentage(wonNum, proposalDenom),
        periodStart,
        periodEnd,
      },
    },
  };
}
