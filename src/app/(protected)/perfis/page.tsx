"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Plus, Pencil } from "lucide-react";
import {
  ANALYSIS_PLAYBOOKS,
  CreateProspectingProfileSchema,
  formatDateTimePtBr,
  type AnalysisPlaybookId,
  type ProspectingProfile,
} from "@/contracts";
import { ApiClientError, apiClient } from "@/lib/api-client";
import { AlertBanner } from "@/components/ui/AlertBanner";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, LoadingState } from "@/components/ui/StateBlocks";

function parseListInput(raw: string): string[] {
  return raw
    .split(/[\n,;]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function PerfisPage() {
  const [profiles, setProfiles] = useState<ProspectingProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<ProspectingProfile | null>(null);

  const [name, setName] = useState("");
  const [offer, setOffer] = useState("");
  const [segmentsText, setSegmentsText] = useState("");
  const [regionsText, setRegionsText] = useState("");
  const [needSignalsText, setNeedSignalsText] = useState("");
  const [exclusionCriteriaText, setExclusionCriteriaText] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadProfiles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.listProfiles();
      setProfiles(res.data);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Não foi possível carregar os perfis de prospecção.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiClient
      .listProfiles()
      .then((res) => {
        if (!active) return;
        setProfiles(res.data);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : "Não foi possível carregar os perfis de prospecção."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function openCreateModal() {
    setEditingProfile(null);
    setSelectedTemplateId("");
    setName("");
    setOffer("");
    setSegmentsText("");
    setRegionsText("");
    setNeedSignalsText("");
    setExclusionCriteriaText("");
    setFormError(null);
    setModalOpen(true);
  }

  function applyPlaybookTemplate(templateId: string) {
    setSelectedTemplateId(templateId);
    if (!templateId) return;
    const found = ANALYSIS_PLAYBOOKS.find((pb) => pb.id === (templateId as AnalysisPlaybookId));
    if (!found) return;
    setName(found.profileTemplate.name);
    setOffer(found.profileTemplate.offer);
    setSegmentsText(found.profileTemplate.segments.join(", "));
    setRegionsText(found.profileTemplate.regions.join(", "));
    setNeedSignalsText(found.profileTemplate.needSignals.join("\n"));
    setExclusionCriteriaText(found.profileTemplate.exclusionCriteria.join("\n"));
  }

  function openEditModal(profile: ProspectingProfile) {
    setEditingProfile(profile);
    setName(profile.name);
    setOffer(profile.offer);
    setSegmentsText(profile.segments.join(", "));
    setRegionsText(profile.regions.join(", "));
    setNeedSignalsText(profile.needSignals.join("\n"));
    setExclusionCriteriaText(profile.exclusionCriteria.join("\n"));
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);

    const payload = {
      name: name.trim(),
      offer: offer.trim(),
      segments: parseListInput(segmentsText),
      regions: parseListInput(regionsText),
      needSignals: parseListInput(needSignalsText),
      exclusionCriteria: parseListInput(exclusionCriteriaText),
    };

    const parsed = CreateProspectingProfileSchema.safeParse(payload);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Verifique os campos informados.");
      return;
    }

    setSubmitting(true);
    try {
      if (editingProfile) {
        const res = await apiClient.updateProfile(editingProfile.id, parsed.data);
        setProfiles((prev) => prev.map((p) => (p.id === res.data.id ? res.data : p)));
      } else {
        const res = await apiClient.createProfile(parsed.data);
        setProfiles((prev) => [res.data, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFormError(err.message);
      } else {
        setFormError("Não foi possível salvar o perfil de prospecção.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Perfis de Prospecção</h1>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            Configurações de oferta, segmentos, regiões, sinais de necessidade e critérios de descarte do workspace.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Novo perfil</span>
        </button>
      </div>

      {error ? (
        <AlertBanner
          variant="error"
          title="Erro ao carregar perfis"
          message={error}
          action={
            <button
              type="button"
              onClick={() => void loadProfiles()}
              className="rounded border border-red-400 bg-white px-3 py-1 text-xs font-semibold text-red-900 hover:bg-red-100"
            >
              Tentar novamente
            </button>
          }
        />
      ) : null}

      {loading ? (
        <LoadingState message="Carregando perfis de prospecção..." />
      ) : profiles.length === 0 ? (
        <EmptyState
          title="Nenhum perfil de prospecção cadastrado"
          description="Crie um perfil para definir oferta, segmentos-alvo e critérios usados nas análises de IA e negociações."
          action={
            <button
              type="button"
              onClick={openCreateModal}
              className="rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
            >
              Criar primeiro perfil
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {profiles.map((profile) => (
            <article
              key={profile.id}
              className="flex flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-[var(--text-primary)]">{profile.name}</h2>
                    <p className="mt-1 text-sm text-[var(--text-secondary)]">
                      <strong className="text-[var(--text-primary)]">Oferta:</strong> {profile.offer}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditModal(profile)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Editar</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <div>
                    <p className="font-semibold uppercase text-[var(--text-secondary)]">Segmentos</p>
                    <p className="mt-1 text-sm text-[var(--text-primary)]">
                      {profile.segments.join(", ")}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold uppercase text-[var(--text-secondary)]">Regiões</p>
                    <p className="mt-1 text-sm text-[var(--text-primary)]">
                      {profile.regions.join(", ")}
                    </p>
                  </div>
                </div>

                {profile.needSignals.length > 0 ? (
                  <div>
                    <p className="text-xs font-semibold uppercase text-[var(--text-secondary)]">
                      Sinais de necessidade
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-sm text-[var(--text-primary)]">
                      {profile.needSignals.map((signal, idx) => (
                        <li key={`${idx}-${signal}`}>{signal}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {profile.exclusionCriteria.length > 0 ? (
                  <div>
                    <p className="text-xs font-semibold uppercase text-[var(--text-secondary)]">
                      Critérios de descarte
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-sm text-[var(--text-secondary)]">
                      {profile.exclusionCriteria.map((item, idx) => (
                        <li key={`${idx}-${item}`}>{item}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>

              <p className="mt-4 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-secondary)]">
                Atualizado em {formatDateTimePtBr(profile.updatedAt)}
              </p>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProfile ? "Editar perfil de prospecção" : "Novo perfil de prospecção"}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError ? <AlertBanner variant="error" message={formError} /> : null}

          {!editingProfile ? (
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
              <label
                htmlFor="profile-playbook-template"
                className="block text-xs font-semibold uppercase text-[var(--text-secondary)]"
              >
                Pré-preencher com modelo de playbook (MIT)
              </label>
              <select
                id="profile-playbook-template"
                value={selectedTemplateId}
                onChange={(e) => applyPlaybookTemplate(e.target.value)}
                className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
              >
                <option value="">Começar em branco</option>
                {ANALYSIS_PLAYBOOKS.map((pb) => (
                  <option key={pb.id} value={pb.id}>
                    {pb.name} ({pb.sourceAttribution})
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div>
            <label
              htmlFor="profile-name"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Nome do perfil <span className="text-red-700">*</span>
            </label>
            <input
              id="profile-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Clínicas Odontológicas SP"
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="profile-offer"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Oferta principal <span className="text-red-700">*</span>
            </label>
            <textarea
              id="profile-offer"
              rows={2}
              required
              value={offer}
              onChange={(e) => setOffer(e.target.value)}
              placeholder="Ex.: Automação de agendamento e site de conversão"
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-segments"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Segmentos (separados por vírgula) <span className="text-red-700">*</span>
              </label>
              <input
                id="profile-segments"
                type="text"
                required
                value={segmentsText}
                onChange={(e) => setSegmentsText(e.target.value)}
                placeholder="Odontologia, Saúde"
                className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="profile-regions"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Regiões (separadas por vírgula) <span className="text-red-700">*</span>
              </label>
              <input
                id="profile-regions"
                type="text"
                required
                value={regionsText}
                onChange={(e) => setRegionsText(e.target.value)}
                placeholder="São Paulo - Zona Sul, ABC Paulista"
                className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="profile-signals"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Sinais de necessidade (um por linha ou separados por vírgula)
            </label>
            <textarea
              id="profile-signals"
              rows={3}
              value={needSignalsText}
              onChange={(e) => setNeedSignalsText(e.target.value)}
              placeholder="Site desatualizado sem agendamento online"
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="profile-exclusions"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Critérios de descarte (um por linha ou separados por vírgula)
            </label>
            <textarea
              id="profile-exclusions"
              rows={2}
              value={exclusionCriteriaText}
              onChange={(e) => setExclusionCriteriaText(e.target.value)}
              placeholder="Franquia nacional com equipe interna fixa"
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={submitting}
              className="rounded-md border border-[var(--border-subtle)] bg-white px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
            >
              {submitting ? "Salvando..." : editingProfile ? "Salvar alterações" : "Criar perfil"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
