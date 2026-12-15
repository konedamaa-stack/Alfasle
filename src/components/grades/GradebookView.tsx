"use client";

import React, { useCallback, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { useToast } from "@/lib/toast-context";
import { Soumission } from "@/types";
import {
  Award,
  TrendingUp,
  CheckCircle2,
  Phone,
  Printer,
  FileSpreadsheet,
  Search,
  RotateCcw,
} from "lucide-react";
import { formatDateTime, findStudentInscription } from "@/lib/utils";

type SortOption = "RECENT" | "NAME_ASC" | "SCORE_DESC" | "SCORE_ASC";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function GradebookView() {
  const {
    currentUser,
    submissions,
    classes,
    users,
    inscriptions,
    etablissements,
  } = useStore();
  const { toast } = useToast();

  const [selectedClass, setSelectedClass] = useState<string>("ALL");
  const [selectedDevoir, setSelectedDevoir] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sortBy, setSortBy] = useState<SortOption>("RECENT");

  const isTeacher = currentUser.role === "TEACHER" || currentUser.role === "ADMIN";
  const isSuperAdmin = currentUser.role === "SUPER_ADMIN";
  const showStudentColumn = isTeacher || isSuperAdmin;
  const isStudent = currentUser.role === "STUDENT";

  const studentIns = isStudent ? findStudentInscription(currentUser, inscriptions) : null;

  const currentEtab = useMemo(() => {
    return (
      etablissements.find(
        (e) =>
          e.id === currentUser.etablissementId ||
          (currentUser.etablissementName &&
            e.name.trim().toLowerCase() === currentUser.etablissementName.trim().toLowerCase())
      ) || etablissements[0]
    );
  }, [etablissements, currentUser.etablissementId, currentUser.etablissementName]);

  const userSchoolClasses = isSuperAdmin
    ? classes
    : classes.filter(
        (c) =>
          c.etablissementId === currentUser.etablissementId ||
          (currentUser.etablissementName && c.etablissementName === currentUser.etablissementName)
      );
  const schoolClassIds = new Set(userSchoolClasses.map((c) => c.id));

  const allGradedSubmissions = submissions.filter(
    (s) =>
      s.status === "GRADED" &&
      s.correction &&
      (isSuperAdmin || !s.classeId || schoolClassIds.size === 0 || schoolClassIds.has(s.classeId))
  );

  const myGradedSubmissions = showStudentColumn
    ? allGradedSubmissions
    : submissions.filter(
        (s) =>
          s.status === "GRADED" &&
          s.correction &&
          (s.studentId === currentUser.id ||
            (s.studentId &&
              currentUser.id &&
              (s.studentId.includes(currentUser.id) || currentUser.id.includes(s.studentId))) ||
            (currentUser.email &&
              s.studentEmail &&
              s.studentEmail.toLowerCase() === currentUser.email.toLowerCase()) ||
            (currentUser.name &&
              s.studentName &&
              s.studentName.trim().toLowerCase() === currentUser.name.trim().toLowerCase()) ||
            (currentUser.username &&
              s.studentEmail &&
              s.studentEmail.toLowerCase().startsWith(currentUser.username.toLowerCase())) ||
            (studentIns &&
              (s.studentId === studentIns.userId ||
                s.studentId === `u_cand_${studentIns.id}` ||
                (s.studentId && s.studentId.includes(studentIns.id)))))
      );

  const getStudentPhone = useCallback(
    (sub: Soumission): string | undefined => {
      const matchedIns = inscriptions.find(
        (i) =>
          i.userId === sub.studentId ||
          (i.userName &&
            sub.studentName &&
            i.userName.trim().toLowerCase() === sub.studentName.trim().toLowerCase())
      );
      if (matchedIns?.userPhone) return matchedIns.userPhone;
      const matchedUser = users.find((u) => u.id === sub.studentId);
      return matchedUser?.phone;
    },
    [inscriptions, users]
  );

  const classOptions = useMemo(() => {
    return Array.from(
      new Set(myGradedSubmissions.map((s) => s.classeTitle).filter(Boolean))
    );
  }, [myGradedSubmissions]);

  const devoirOptions = useMemo(() => {
    const base =
      selectedClass === "ALL"
        ? myGradedSubmissions
        : myGradedSubmissions.filter((s) => s.classeTitle === selectedClass);
    return Array.from(new Set(base.map((s) => s.devoirTitle).filter(Boolean)));
  }, [myGradedSubmissions, selectedClass]);

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = myGradedSubmissions.filter((sub) => {
      if (selectedClass !== "ALL" && sub.classeTitle !== selectedClass) return false;
      if (selectedDevoir !== "ALL" && sub.devoirTitle !== selectedDevoir) return false;

      if (q) {
        const phone = getStudentPhone(sub) || "";
        const haystack = [
          sub.devoirTitle,
          sub.classeTitle,
          sub.studentName,
          sub.correction?.feedback || "",
          phone,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    const sorted = [...filtered];
    if (sortBy === "NAME_ASC") {
      sorted.sort((a, b) => (a.studentName || "").localeCompare(b.studentName || "", "fr"));
    } else if (sortBy === "SCORE_DESC") {
      sorted.sort((a, b) => {
        const ratioA = (a.correction?.score || 0) / (a.correction?.maxScore || 20);
        const ratioB = (b.correction?.score || 0) / (b.correction?.maxScore || 20);
        return ratioB - ratioA;
      });
    } else if (sortBy === "SCORE_ASC") {
      sorted.sort((a, b) => {
        const ratioA = (a.correction?.score || 0) / (a.correction?.maxScore || 20);
        const ratioB = (b.correction?.score || 0) / (b.correction?.maxScore || 20);
        return ratioA - ratioB;
      });
    } else {
      sorted.sort((a, b) => {
        const dateA = new Date(a.correction?.gradedAt || a.submittedAt).getTime() || 0;
        const dateB = new Date(b.correction?.gradedAt || b.submittedAt).getTime() || 0;
        return dateB - dateA;
      });
    }

    return sorted;
  }, [myGradedSubmissions, selectedClass, selectedDevoir, searchQuery, sortBy, getStudentPhone]);

  const stats = useMemo(() => {
    if (filteredSubmissions.length === 0) {
      return {
        averageOutOf20: "—",
        successRate: "—",
        minScore: "—",
        maxScore: "—",
      };
    }

    const scoresOn20 = filteredSubmissions.map((s) => {
      const score = s.correction?.score || 0;
      const max = s.correction?.maxScore || 20;
      return max > 0 ? (score / max) * 20 : score;
    });

    const total = scoresOn20.reduce((acc, v) => acc + v, 0);
    const avg = (total / scoresOn20.length).toFixed(2);
    const passed = scoresOn20.filter((v) => v >= 10).length;
    const rate = Math.round((passed / scoresOn20.length) * 100);
    const min = Math.min(...scoresOn20).toFixed(2).replace(/\.00$/, "");
    const max = Math.max(...scoresOn20).toFixed(2).replace(/\.00$/, "");

    return {
      averageOutOf20: avg,
      successRate: `${rate} %`,
      minScore: `${min} / 20`,
      maxScore: `${max} / 20`,
    };
  }, [filteredSubmissions]);

  const hasActiveFilters =
    selectedClass !== "ALL" ||
    selectedDevoir !== "ALL" ||
    searchQuery.trim().length > 0 ||
    sortBy !== "RECENT";

  const handleResetFilters = () => {
    setSelectedClass("ALL");
    setSelectedDevoir("ALL");
    setSearchQuery("");
    setSortBy("RECENT");
  };

  const handlePrint = () => {
    if (typeof window === "undefined") return;
    window.print();
  };

  const handleExportExcel = () => {
    if (typeof window === "undefined" || filteredSubmissions.length === 0) return;

    const schoolName =
      currentEtab?.name || currentUser.etablissementName || "جامعة النور الإسلامية";
    const printedAt = new Date().toLocaleString("fr-FR");

    const rowsHtml = filteredSubmissions
      .map((sub, idx) => {
        const phone = getStudentPhone(sub) || "";
        const scoreText = `${sub.correction?.score ?? ""} / ${sub.correction?.maxScore ?? 20}`;
        const dateText = formatDateTime(sub.correction?.gradedAt || sub.submittedAt);

        return `
          <tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td>${escapeHtml(sub.devoirTitle || "")}</td>
            <td>${escapeHtml(sub.classeTitle || "")}</td>
            ${showStudentColumn ? `<td>${escapeHtml(sub.studentName || "")}</td><td>${escapeHtml(phone)}</td>` : ""}
            <td style="text-align:center; font-weight:bold;">${escapeHtml(scoreText)}</td>
            <td>${escapeHtml(sub.correction?.feedback || "")}</td>
            <td>${escapeHtml(dateText)}</td>
          </tr>
        `;
      })
      .join("");

    const colCount = showStudentColumn ? 8 : 6;
    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: Calibri, Arial, sans-serif; }
          th { background-color: #059669; color: #ffffff; font-weight: bold; padding: 8px; border: 1px solid #cbd5e1; }
          td { padding: 7px; border: 1px solid #cbd5e1; font-size: 11pt; }
          .title { font-size: 14pt; font-weight: bold; background-color: #064e3b; color: #ffffff; }
          .meta { background-color: #f8fafc; font-weight: bold; }
        </style>
      </head>
      <body>
        <table>
          <tr><th colspan="${colCount}" class="title">${escapeHtml(schoolName)} — LISTE DES NOTES</th></tr>
          <tr>
            <td colspan="${colCount}" class="meta">
              Classe : ${escapeHtml(selectedClass === "ALL" ? "Toutes" : selectedClass)} |
              Devoir : ${escapeHtml(selectedDevoir === "ALL" ? "Tous" : selectedDevoir)} |
              Moyenne : ${escapeHtml(stats.averageOutOf20)} / 20 |
              Copies : ${filteredSubmissions.length} |
              Date : ${escapeHtml(printedAt)}
            </td>
          </tr>
          <tr>
            <th>N°</th>
            <th>Devoir / TP</th>
            <th>Classe</th>
            ${showStudentColumn ? "<th>Étudiant</th><th>Téléphone</th>" : ""}
            <th>Note Obtenue</th>
            <th>Appréciation</th>
            <th>Date</th>
          </tr>
          ${rowsHtml}
        </table>
      </body>
      </html>
    `;

    const blob = new Blob(["\uFEFF" + html], {
      type: "application/vnd.ms-excel;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const classSlug = selectedClass === "ALL" ? "toutes-classes" : selectedClass.replace(/\s+/g, "_");
    a.download = `liste-notes-${classSlug}.xls`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);

    toast.success("Export Excel généré", `${filteredSubmissions.length} note(s) exportée(s).`);
  };

  const establishmentDisplayName =
    currentEtab?.name || currentUser.etablissementName || "جامعة النور الإسلامية";
  const establishmentLogo = currentEtab?.logoUrl || "/icon-192.png";
  const printDateStr = new Date().toLocaleString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* ================= SCREEN VIEW ================= */}
      <div className="space-y-6 print:hidden">
        {/* Header + Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              {showStudentColumn
                ? "Relevé Général des Notes & Analytics"
                : "Mon Relevé de Notes & Évaluations"}
            </h2>
            <p className="text-xs text-slate-400">
              {showStudentColumn
                ? "Consultez, filtrez et imprimez l'historique complet des évaluations et la moyenne des promotions"
                : "Retrouvez vos notes obtenues, appréciations et imprimez votre relevé de notes"}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={filteredSubmissions.length === 0}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 disabled:cursor-not-allowed text-emerald-700 border border-emerald-200 text-xs font-bold shadow-xs transition-all cursor-pointer"
              title="Exporter la liste filtrée au format Excel"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>Exporter Excel</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              disabled={filteredSubmissions.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold shadow-md shadow-indigo-600/20 transition-all cursor-pointer"
              title="Imprimer la liste des notes (ou enregistrer en PDF)"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimer la liste</span>
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="glass-card rounded-2xl p-5 border border-slate-200 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-400">Moyenne Globale</p>
              <p className="text-2xl font-bold text-indigo-600">{stats.averageOutOf20} / 20</p>
              <p className="text-[11px] text-emerald-600 font-medium">
                {filteredSubmissions.length > 0 ? "Calculée sur la sélection" : "Aucune donnée"}
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-600">
              <Award className="w-6 h-6" />
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5 border border-slate-200 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-400">Copies Corrigées</p>
              <p className="text-2xl font-bold text-slate-900">{filteredSubmissions.length}</p>
              <p className="text-[11px] text-slate-400">
                {hasActiveFilters
                  ? `Sur ${myGradedSubmissions.length} au total`
                  : "Sur l'ensemble des devoirs"}
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="w-6 h-6" />
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5 border border-slate-200 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-400">Taux de Réussite</p>
              <p className="text-2xl font-bold text-emerald-600">{stats.successRate}</p>
              <p className="text-[11px] text-slate-400">Notes supérieures ou égales à 10/20</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-600">
              <TrendingUp className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="glass-panel rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                showStudentColumn
                  ? "Rechercher un élève, téléphone, devoir ou classe..."
                  : "Rechercher un devoir, une classe ou une appréciation..."
              }
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedClass}
              onChange={(e) => {
                setSelectedClass(e.target.value);
                setSelectedDevoir("ALL");
              }}
              aria-label="Filtrer par classe"
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option value="ALL">Toutes les classes ({classOptions.length})</option>
              {classOptions.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>

            <select
              value={selectedDevoir}
              onChange={(e) => setSelectedDevoir(e.target.value)}
              aria-label="Filtrer par devoir"
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option value="ALL">Tous les devoirs ({devoirOptions.length})</option>
              {devoirOptions.map((dev) => (
                <option key={dev} value={dev}>
                  {dev}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Trier les notes"
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option value="RECENT">Plus récentes</option>
              {showStudentColumn && <option value="NAME_ASC">Nom élève (A-Z)</option>}
              <option value="SCORE_DESC">Note décroissante</option>
              <option value="SCORE_ASC">Note croissante</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                title="Réinitialiser les filtres"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Réinitialiser</span>
              </button>
            )}
          </div>
        </div>

        {/* Grade Table */}
        <div className="glass-panel rounded-2xl border border-slate-200 overflow-hidden shadow-xl">
          <div className="p-5 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-sm font-bold text-slate-900">
              Détail des Évaluations ({filteredSubmissions.length})
            </h3>
            {hasActiveFilters && (
              <span className="text-[11px] font-medium text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200">
                Liste filtrée prête à imprimer
              </span>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs text-slate-600">
              <thead className="bg-white text-slate-400 uppercase tracking-wider text-[10px] border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Devoir / TP</th>
                  <th className="px-5 py-3">Classe</th>
                  {showStudentColumn && <th className="px-5 py-3">Étudiant</th>}
                  <th className="px-5 py-3">Note Obtenue</th>
                  <th className="px-5 py-3">Appréciation</th>
                  <th className="px-5 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredSubmissions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={showStudentColumn ? 6 : 5}
                      className="text-center py-12 text-slate-500"
                    >
                      {myGradedSubmissions.length === 0
                        ? "Aucune note enregistrée pour le moment."
                        : "Aucune note ne correspond aux filtres sélectionnés."}
                    </td>
                  </tr>
                ) : (
                  filteredSubmissions.map((sub) => {
                    const stPhone = showStudentColumn ? getStudentPhone(sub) : undefined;
                    return (
                      <tr key={sub.id} className="hover:bg-slate-100 transition-colors">
                        <td className="px-5 py-4 font-bold text-slate-900">{sub.devoirTitle}</td>
                        <td className="px-5 py-4 text-indigo-600">{sub.classeTitle}</td>
                        {showStudentColumn && (
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-2">
                              <img
                                src={
                                  sub.studentAvatar ||
                                  "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100"
                                }
                                alt={sub.studentName}
                                className="w-7 h-7 rounded-full object-cover shrink-0"
                              />
                              <div>
                                <span className="font-semibold text-slate-900 block">
                                  {sub.studentName}
                                </span>
                                {stPhone && (
                                  <div className="flex items-center gap-1.5 mt-0.5">
                                    <a
                                      href={`tel:${stPhone}`}
                                      className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-bold hover:underline"
                                      title="Appeler cet élève"
                                    >
                                      <Phone className="w-2.5 h-2.5 text-emerald-600" />
                                      <span>{stPhone}</span>
                                    </a>
                                    <a
                                      href={`https://wa.me/${stPhone.replace(/[^0-9]/g, "")}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="px-1.5 py-0.2 rounded bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-[9px] font-bold"
                                      title="WhatsApp"
                                    >
                                      WhatsApp
                                    </a>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        )}
                        <td className="px-5 py-4">
                          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-600 font-extrabold border border-emerald-500/30 text-xs">
                            {sub.correction?.score} / {sub.correction?.maxScore}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-slate-600 max-w-xs truncate">
                          {sub.correction?.feedback}
                        </td>
                        <td className="px-5 py-4 text-slate-400 text-[11px]">
                          {formatDateTime(sub.correction?.gradedAt || sub.submittedAt)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ================= OFFICIAL PRINT SHEET ================= */}
      <div className="hidden print:block text-slate-900 bg-white">
        {/* Official Establishment Header */}
        <div className="flex items-center justify-between border-b-2 border-slate-800 pb-4 mb-4">
          <div className="flex items-center gap-3">
            <img
              src={establishmentLogo}
              alt={establishmentDisplayName}
              className="w-14 h-14 object-contain rounded-lg border border-slate-200 p-0.5"
            />
            <div>
              <h1 className="text-lg font-black text-slate-900 leading-tight">
                {establishmentDisplayName}
              </h1>
              {currentEtab?.city && (
                <p className="text-[11px] text-slate-600">
                  {currentEtab.city}
                  {currentEtab.country ? `, ${currentEtab.country}` : ""}
                </p>
              )}
              <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider mt-0.5">
                {showStudentColumn ? "Liste Officielle des Notes" : "Relevé de Notes Individuel"}
              </p>
            </div>
          </div>

          <div className="text-right text-[11px] text-slate-600 space-y-0.5">
            <p>
              <span className="font-semibold text-slate-800">Date d&apos;impression :</span>{" "}
              {printDateStr}
            </p>
            <p>
              <span className="font-semibold text-slate-800">Édité par :</span> {currentUser.name}
            </p>
            <p>
              <span className="font-semibold text-slate-800">Classe :</span>{" "}
              {selectedClass === "ALL" ? "Toutes les classes" : selectedClass}
            </p>
            <p>
              <span className="font-semibold text-slate-800">Devoir / TP :</span>{" "}
              {selectedDevoir === "ALL" ? "Tous les devoirs" : selectedDevoir}
            </p>
          </div>
        </div>

        {/* Print Summary Metrics */}
        <div className="grid grid-cols-4 gap-2 mb-4">
          <div className="border border-slate-300 rounded-lg p-2.5 bg-slate-50">
            <p className="text-[10px] uppercase text-slate-500 font-semibold">Nombre de Notes</p>
            <p className="text-sm font-black text-slate-900">{filteredSubmissions.length}</p>
          </div>
          <div className="border border-slate-300 rounded-lg p-2.5 bg-slate-50">
            <p className="text-[10px] uppercase text-slate-500 font-semibold">Moyenne Générale</p>
            <p className="text-sm font-black text-indigo-700">{stats.averageOutOf20} / 20</p>
          </div>
          <div className="border border-slate-300 rounded-lg p-2.5 bg-slate-50">
            <p className="text-[10px] uppercase text-slate-500 font-semibold">Min / Max</p>
            <p className="text-xs font-bold text-slate-900">
              {stats.minScore} — {stats.maxScore}
            </p>
          </div>
          <div className="border border-slate-300 rounded-lg p-2.5 bg-slate-50">
            <p className="text-[10px] uppercase text-slate-500 font-semibold">Taux de Réussite</p>
            <p className="text-sm font-black text-emerald-700">{stats.successRate}</p>
          </div>
        </div>

        {/* Crisp Printable Table */}
        <table className="w-full border-collapse text-[11px] text-slate-800">
          <thead>
            <tr className="bg-slate-100 text-slate-900">
              <th className="border border-slate-300 px-2 py-2 text-center w-8">N°</th>
              <th className="border border-slate-300 px-2.5 py-2 text-left">Devoir / TP</th>
              <th className="border border-slate-300 px-2.5 py-2 text-left">Classe</th>
              {showStudentColumn && (
                <>
                  <th className="border border-slate-300 px-2.5 py-2 text-left">Étudiant</th>
                  <th className="border border-slate-300 px-2.5 py-2 text-left">Téléphone</th>
                </>
              )}
              <th className="border border-slate-300 px-2.5 py-2 text-center whitespace-nowrap">
                Note
              </th>
              <th className="border border-slate-300 px-2.5 py-2 text-left">Appréciation</th>
              <th className="border border-slate-300 px-2.5 py-2 text-left whitespace-nowrap">
                Date
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredSubmissions.length === 0 ? (
              <tr>
                <td
                  colSpan={showStudentColumn ? 8 : 6}
                  className="border border-slate-300 px-3 py-6 text-center text-slate-500"
                >
                  Aucune note à imprimer.
                </td>
              </tr>
            ) : (
              filteredSubmissions.map((sub, index) => {
                const stPhone = showStudentColumn ? getStudentPhone(sub) : undefined;
                return (
                  <tr key={`print_${sub.id}`} className={index % 2 === 1 ? "bg-slate-50/70" : ""}>
                    <td className="border border-slate-300 px-2 py-1.5 text-center font-semibold">
                      {index + 1}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-semibold text-slate-900">
                      {sub.devoirTitle}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5">{sub.classeTitle}</td>
                    {showStudentColumn && (
                      <>
                        <td className="border border-slate-300 px-2.5 py-1.5 font-semibold text-slate-900">
                          {sub.studentName}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1.5 font-mono text-[10px]">
                          {stPhone || "—"}
                        </td>
                      </>
                    )}
                    <td className="border border-slate-300 px-2.5 py-1.5 text-center font-extrabold text-slate-900 whitespace-nowrap">
                      {sub.correction?.score} / {sub.correction?.maxScore}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5">
                      {sub.correction?.feedback || "—"}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5 text-[10px] whitespace-nowrap">
                      {formatDateTime(sub.correction?.gradedAt || sub.submittedAt)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {/* Signature Block */}
        <div className="mt-8 pt-4 grid grid-cols-2 gap-8 text-[11px] text-slate-700 break-inside-avoid">
          <div>
            <p className="font-bold text-slate-900">
              {showStudentColumn ? "Visa de l'Enseignant / Formateur" : "Signature de l'Étudiant / Parent"}
            </p>
            <div className="mt-10 border-t border-slate-400 w-48" />
          </div>
          <div className="text-right flex flex-col items-end">
            <p className="font-bold text-slate-900">Cachet et Signature de la Direction</p>
            <div className="mt-10 border-t border-slate-400 w-48" />
          </div>
        </div>
      </div>
    </div>
  );
}
