"use client";

import React from "react";
import { useStore } from "@/lib/store";
import {
  LayoutDashboard,
  GraduationCap,
  BookOpen,
  FileCheck2,
  Users,
  UserCheck,
  Settings,
  Compass,
  Award,
  BarChart3,
  Video,
  FolderKanban,
  School,
  HeartHandshake,
  Shield,
  Sparkles,
  LogOut,
  X,
} from "lucide-react";
import { ConfirmModal } from "@/components/common/ConfirmModal";
import { findStudentInscription, findStudentClass } from "@/lib/utils";

export type NavTab =
  | "dashboard"
  | "superadmin"
  | "etablissements"
  | "classes"
  | "catalog"
  | "inscriptions"
  | "courses"
  | "assignments"
  | "grades"
  | "analytics"
  | "settings";

interface SidebarProps {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  onOpenSuperAdminModal?: () => void;
  onLogout?: () => void;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
}

export function Sidebar({
  activeTab,
  setActiveTab,
  onLogout,
  isOpenMobile,
  onCloseMobile,
}: SidebarProps) {
  const { currentUser, classes, inscriptions, submissions, assignments, etablissements } = useStore();
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = React.useState(false);

  const isSuperAdmin = currentUser.role === "SUPER_ADMIN";
  const userEtabId = currentUser.etablissementId;

  const schoolClasses = classes.filter((c) => {
    if (isSuperAdmin) return true;
    if (userEtabId) {
      return (
        c.etablissementId === userEtabId ||
        (currentUser.etablissementName && c.etablissementName === currentUser.etablissementName)
      );
    }
    return true;
  });
  const schoolClassIds = new Set(schoolClasses.map((c) => c.id));

  const schoolInscriptions = inscriptions.filter((i) => {
    if (isSuperAdmin) return true;
    if (userEtabId) {
      return (
        i.etablissementId === userEtabId ||
        (currentUser.etablissementName && i.etablissementName === currentUser.etablissementName) ||
        schoolClassIds.has(i.classeId)
      );
    }
    return true;
  });

  const pendingInscriptionsCount = schoolInscriptions.filter((i) => i.status === "PENDING").length;
  const schoolSubmissions = submissions.filter((s) => {
    if (isSuperAdmin) return true;
    if (userEtabId) {
      return !s.classeId || schoolClassIds.size === 0 || schoolClassIds.has(s.classeId);
    }
    return true;
  });
  const pendingGradingCount = schoolSubmissions.filter((s) => s.status === "SUBMITTED").length;

  const studentInscription = currentUser.role === "STUDENT" ? findStudentInscription(currentUser, inscriptions) : null;
  const studentClass = currentUser.role === "STUDENT" ? findStudentClass(currentUser, inscriptions, classes) : null;
  const studentClassId = studentClass?.id || studentInscription?.classeId || currentUser.classeId;
  const submittedIds = new Set(
    submissions.filter((s) => s.studentId === currentUser.id).map((s) => s.devoirId)
  );
  const pendingAssignmentsCount = assignments.filter((a) => {
    if (currentUser.role === "STUDENT") {
      if (!studentClassId || a.classeId !== studentClassId) return false;
      if (submittedIds.has(a.id)) return false;
    }
    return true;
  }).length;

  const getNavItems = () => {
    switch (currentUser.role) {
      case "SUPER_ADMIN":
        return [
          {
            id: "etablissements",
            label: "Établissements Scolaires",
            icon: <School className="w-4 h-4 text-amber-600" />,
            badge: `${etablissements.length} Écoles`,
            badgeColor: "bg-amber-500/20 text-amber-600 border-amber-500/30",
          },
          {
            id: "classes",
            label: "Gestion des Classes",
            icon: <FolderKanban className="w-4 h-4 text-purple-600" />,
            badge: `${classes.length} Classes`,
            badgeColor: "bg-purple-500/20 text-purple-600 border-purple-500/30",
          },
          {
            id: "superadmin",
            label: "Console Root Master",
            icon: <Shield className="w-4 h-4 text-emerald-600" />,
          },
          { id: "dashboard", label: "Vue Pédagogique", icon: <LayoutDashboard className="w-4 h-4" /> },
          {
            id: "inscriptions",
            label: "Inscriptions Globales",
            icon: <Users className="w-4 h-4" />,
            badge: pendingInscriptionsCount > 0 ? `${pendingInscriptionsCount} en attente` : null,
            badgeColor: "bg-amber-500/20 text-amber-600 border-amber-500/30",
          },
          { id: "courses", label: "Tous les Cours", icon: <Video className="w-4 h-4" /> },
          {
            id: "assignments",
            label: "Devoirs & Corrections",
            icon: <FileCheck2 className="w-4 h-4" />,
            badge: pendingGradingCount > 0 ? `${pendingGradingCount} à corriger` : null,
            badgeColor: "bg-rose-500/20 text-rose-600 border-rose-500/30",
          },
          { id: "analytics", label: "Métriques & Rapports", icon: <BarChart3 className="w-4 h-4" /> },
          { id: "settings", label: "Paramètres Multi-Tenant", icon: <Settings className="w-4 h-4" /> },
        ];

      case "TEACHER":
        return [
          { id: "dashboard", label: "Tableau de Bord", icon: <LayoutDashboard className="w-4 h-4" /> },
          { id: "classes", label: "Mes Classes", icon: <FolderKanban className="w-4 h-4" /> },
          {
            id: "inscriptions",
            label: "Préinscriptions",
            icon: <UserCheck className="w-4 h-4" />,
            badge: pendingInscriptionsCount > 0 ? pendingInscriptionsCount : null,
            badgeColor: "bg-amber-500/20 text-amber-600 border-amber-500/30",
          },
          { id: "courses", label: "Cours & Vidéos", icon: <Video className="w-4 h-4" /> },
          {
            id: "assignments",
            label: "Devoirs & Corrections",
            icon: <FileCheck2 className="w-4 h-4" />,
            badge: pendingGradingCount > 0 ? `${pendingGradingCount} à corriger` : null,
            badgeColor: "bg-purple-500/20 text-purple-600 border-purple-500/30",
          },
          { id: "analytics", label: "Statistiques & Notes", icon: <BarChart3 className="w-4 h-4" /> },
        ];

      case "STUDENT":
        return [
          { id: "dashboard", label: "Mon Espace", icon: <LayoutDashboard className="w-4 h-4" /> },
          { id: "classes", label: "Ma Classe Inscrite", icon: <GraduationCap className="w-4 h-4" /> },
          { id: "catalog", label: "Catalogue des Classes", icon: <Compass className="w-4 h-4" /> },
          { id: "courses", label: "Mes Cours & Leçons", icon: <BookOpen className="w-4 h-4" /> },
          {
            id: "assignments",
            label: "Mes Devoirs",
            icon: <FileCheck2 className="w-4 h-4" />,
            badge: pendingAssignmentsCount > 0 ? pendingAssignmentsCount : null,
            badgeColor: "bg-blue-500/20 text-blue-600 border-blue-500/30",
          },
          { id: "grades", label: "Mes Notes & Relevés", icon: <Award className="w-4 h-4" /> },
        ];

      case "PARENT":
        return [
          { id: "dashboard", label: "Espace Famille", icon: <LayoutDashboard className="w-4 h-4" /> },
          { id: "classes", label: "Classes des Enfants", icon: <GraduationCap className="w-4 h-4" /> },
          { id: "courses", label: "Cours & Programmes", icon: <BookOpen className="w-4 h-4" /> },
          { id: "grades", label: "Bulletins & Notes", icon: <Award className="w-4 h-4" /> },
        ];

      case "ADMIN":
        return [
          {
            id: "dashboard",
            label: "Direction & Administration",
            icon: <School className="w-4 h-4 text-emerald-600" />,
            badge: currentUser.etablissementName ? currentUser.etablissementName.slice(0, 16) : "Mon Établissement",
            badgeColor: "bg-emerald-50 text-emerald-700 border-emerald-200",
          },
          { id: "classes", label: "Classes de l'Établissement", icon: <FolderKanban className="w-4 h-4" /> },
          {
            id: "inscriptions",
            label: "Préinscriptions",
            icon: <UserCheck className="w-4 h-4" />,
            badge: pendingInscriptionsCount > 0 ? `${pendingInscriptionsCount} en attente` : null,
            badgeColor: "bg-amber-50 text-amber-700 border-amber-200",
          },
          { id: "courses", label: "Cours & Formations", icon: <BookOpen className="w-4 h-4" /> },
          {
            id: "assignments",
            label: "Devoirs & Corrections",
            icon: <FileCheck2 className="w-4 h-4" />,
            badge: pendingGradingCount > 0 ? `${pendingGradingCount} à corriger` : null,
            badgeColor: "bg-rose-50 text-rose-700 border-rose-200",
          },
          { id: "grades", label: "Notes & Relevés", icon: <Award className="w-4 h-4" /> },
          { id: "analytics", label: "Statistiques Établissement", icon: <BarChart3 className="w-4 h-4" /> },
        ];

      default:
        return [
          {
            id: "dashboard",
            label: "Direction & Inscriptions",
            icon: <School className="w-4 h-4 text-emerald-600" />,
            badge: "Campus",
            badgeColor: "bg-emerald-50 text-emerald-700 border-emerald-200",
          },
          {
            id: "etablissements",
            label: "Établissements Scolaires",
            icon: <School className="w-4 h-4 text-rose-500" />,
            badge: `${etablissements?.length || 0} Écoles`,
            badgeColor: "bg-rose-50 text-rose-700 border-rose-200",
          },
          { id: "classes", label: "Classes du Campus", icon: <FolderKanban className="w-4 h-4" /> },
        ];
    }
  };

  const navItems = getNavItems() || [];

  const renderSidebarContent = (isMobile = false) => (
    <div className="space-y-5 flex-1 flex flex-col justify-between">
      <div className="space-y-5">
        <div>
          <div className="flex items-center justify-between px-3 mb-3">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Menu Principal
            </p>
            {isMobile && onCloseMobile && (
              <button
                onClick={onCloseMobile}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:text-slate-900 cursor-pointer"
                aria-label="Fermer le menu"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id as NavTab);
                    if (isMobile && onCloseMobile) onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    isActive
                      ? item.id === "superadmin"
                        ? "bg-gradient-to-r from-amber-600 to-orange-600 text-white font-bold shadow-md shadow-amber-600/20"
                        : "bg-indigo-600 text-white font-semibold shadow-md shadow-indigo-600/20"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {item.icon}
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        isActive ? "bg-slate-100 text-slate-900 border-slate-200" : item.badgeColor
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>



        {/* Super Admin Access Banner (uniquement pour le rôle SUPER_ADMIN) */}
        {currentUser.role === "SUPER_ADMIN" && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 space-y-2.5 shadow-sm">
            <div className="flex items-center gap-2 text-amber-800 text-xs font-bold font-mono">
              <Shield className="w-3.5 h-3.5 text-amber-600" />
              <span>Console Root Master</span>
            </div>
            <p className="text-[10px] text-slate-600 leading-relaxed">
              Création d&apos;établissements, quotas d&apos;élèves et gestion globale des sous-domaines.
            </p>
            <button
              onClick={() => {
                setActiveTab("superadmin");
                if (isMobile && onCloseMobile) onCloseMobile();
              }}
              className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white font-extrabold text-[11px] flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer"
            >
              <span>Ouvrir Console Master &rarr;</span>
            </button>
          </div>
        )}

        {/* Quick status card */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            <span className="text-[11px] font-semibold text-emerald-700">Plateforme en Ligne</span>
          </div>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            Année Académique 2026-2027 • Multi-Campus
          </p>
        </div>
      </div>

      {/* Footer support & Logout */}
      <div className="pt-3 border-t border-slate-200 space-y-2.5">
        {onLogout && (
          <button
            onClick={() => setIsLogoutConfirmOpen(true)}
            className="w-full py-2.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-sm group cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-rose-600 group-hover:-translate-x-0.5 transition-transform" />
            <span>Se Déconnecter</span>
          </button>
        )}
        <p className="text-[10px] text-slate-400 text-center">
          AlFasle v1.0.0 • Tous droits réservés
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="w-64 shrink-0 bg-white border-r border-slate-200 p-4 flex flex-col justify-between hidden md:flex min-h-[calc(100vh-65px)] shadow-sm print:hidden">
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Slide-Over Drawer with Backdrop */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 md:hidden animate-fadeIn print:hidden">
          {/* Backdrop Blur Overlay */}
          <div
            onClick={onCloseMobile}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          />

          {/* Drawer Container */}
          <aside className="absolute top-0 bottom-0 left-0 w-72 max-w-[85vw] bg-white border-r border-slate-200 p-4 flex flex-col justify-between shadow-2xl z-10 overflow-y-auto">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Sleek Logout Confirmation Dialog */}
      <ConfirmModal
        isOpen={isLogoutConfirmOpen}
        onClose={() => setIsLogoutConfirmOpen(false)}
        onConfirm={() => {
          if (onLogout) onLogout();
        }}
        title="Déconnexion de session"
        message="Voulez-vous vraiment vous déconnecter de votre compte AlFasle ?"
        confirmLabel="Se Déconnecter"
        cancelLabel="Rester Connecté"
        variant="logout"
      />
    </>
  );
}
