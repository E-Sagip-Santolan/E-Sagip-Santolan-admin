"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import Badge from "@/components/Badge";
import Button from "@/components/Button";
import Card from "@/components/Card";
import Icon from "@/components/Icon";
import Input from "@/components/Input";
import Modal from "@/components/Modal";
import NoAccess from "@/components/NoAccess";
import Select from "@/components/Select";
import Table from "@/components/Table";
import {
  archiveCommunityItem,
  createAppHelpEntry,
  createCommunityItem,
  createEmergencyContact,
  createEvacuationCenter,
  createPreparednessTip,
  deleteAppHelpEntry,
  deleteEmergencyContact,
  deleteEvacuationCenter,
  deletePreparednessTip,
  getAppHelpEntries,
  getCommunityItems,
  getEmergencyContacts,
  getEvacuationCenters,
  getPreparednessTips,
  publishCommunityItem,
  updateAppHelpEntry,
  updateCommunityItem,
  updateEmergencyContact,
  updateEvacuationCenter,
  updatePreparednessTip,
} from "@/lib/api";
import { can } from "@/lib/auth";
import { formatDateTime } from "@/lib/rbac";
import styles from "./page.module.css";

const TABS = [
  { id: "items", label: "Announcements & alerts", icon: "community" },
  { id: "centers", label: "Evacuation centers", icon: "pin" },
  { id: "contacts", label: "Emergency directory", icon: "phone" },
  { id: "tips", label: "Preparedness tips", icon: "shield" },
  { id: "app_help", label: "App help (Guide)", icon: "logs" },
];

const CENTER_STATUS_OPTIONS = [
  { value: "open", label: "Open" },
  { value: "standby", label: "Standby" },
  { value: "full", label: "Full" },
  { value: "closed", label: "Closed" },
];

const TIP_PHASE_OPTIONS = [
  { value: "", label: "All / General" },
  { value: "before", label: "Before disaster" },
  { value: "during", label: "During disaster" },
  { value: "after", label: "After disaster" },
];

function getCenterStatusVariant(status) {
  if (status === "open") return "success";
  if (status === "standby") return "warning";
  if (status === "full" || status === "closed") return "danger";
  return "neutral";
}

const ITEM_TYPE_OPTIONS = [
  { value: "announcement", label: "Announcement" },
  { value: "advisory", label: "Advisory" },
  { value: "emergency_alert", label: "Emergency alert" },
];

const ITEM_TYPE_FILTER_OPTIONS = [
  { value: "", label: "All types" },
  ...ITEM_TYPE_OPTIONS,
];

const ITEM_STATUS_FILTER_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
  { value: "archived", label: "Archived" },
];

const CONTACT_CATEGORY_SUGGESTIONS = [
  "Emergency",
  "BDRRMC",
  "City Rescue",
  "Medical",
  "Fire",
  "Police",
  "Utility",
];

function getItemTypeMeta(type) {
  switch (type) {
    case "emergency_alert":
      return { label: "EMERGENCY ALERT", tone: "danger" };
    case "advisory":
      return { label: "ADVISORY", tone: "warning" };
    default:
      return { label: "ANNOUNCEMENT", tone: "primary" };
  }
}

function getItemStatusMeta(status) {
  switch (status) {
    case "published":
      return { label: "Published", variant: "success" };
    case "archived":
      return { label: "Archived", variant: "neutral" };
    default:
      return { label: "Draft", variant: "warning" };
  }
}

export default function CommunityPage() {
  const { user } = useAuth();
  const hasAccess = can("community_publishing", user);

  const [activeTab, setActiveTab] = useState("items");
  const [feedback, setFeedback] = useState(null);
  const [error, setError] = useState("");

  // Tab 1: Community Items
  const [items, setItems] = useState([]);
  const [itemsMeta, setItemsMeta] = useState({ page: 1, per_page: 10, total: 0, last_page: 1 });
  const [itemsLoading, setItemsLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [itemsPage, setItemsPage] = useState(1);
  const [itemActionId, setItemActionId] = useState(null);

  // Tab 2: Evacuation Centers
  const [centers, setCenters] = useState([]);
  const [centersLoading, setCentersLoading] = useState(false);

  // Tab 3: Emergency Contacts
  const [contacts, setContacts] = useState([]);
  const [contactsLoading, setContactsLoading] = useState(false);

  // Tab 4: Preparedness Tips
  const [tips, setTips] = useState([]);
  const [tipsLoading, setTipsLoading] = useState(false);

  // Tab 5: App Help Entries (Guide)
  const [helpEntries, setHelpEntries] = useState([]);
  const [helpLoading, setHelpLoading] = useState(false);

  // Item Modal (create/edit)
  const [itemModal, setItemModal] = useState({ open: false, editing: null });
  const [itemForm, setItemForm] = useState({ type: "announcement", title: "", body: "" });
  const [itemErrors, setItemErrors] = useState({});
  const [itemSaving, setItemSaving] = useState(false);

  // Center Modal
  const [centerModal, setCenterModal] = useState({ open: false, editing: null });
  const [centerForm, setCenterForm] = useState({
    name: "",
    address: "",
    status: "open",
    capacity_summary: "",
    phone_number: "",
    notes: "",
  });
  const [centerErrors, setCenterErrors] = useState({});
  const [centerSaving, setCenterSaving] = useState(false);

  // Contact Modal
  const [contactModal, setContactModal] = useState({ open: false, editing: null });
  const [contactForm, setContactForm] = useState({
    name: "",
    phone_number: "",
    category: "",
    hours: "",
    is_primary: false,
  });
  const [contactErrors, setContactErrors] = useState({});
  const [contactSaving, setContactSaving] = useState(false);

  // Tip Modal
  const [tipModal, setTipModal] = useState({ open: false, editing: null });
  const [tipForm, setTipForm] = useState({
    title: "",
    body: "",
    keywords: "",
    badge: "",
    phase: "",
    hazard: "",
    checklistText: "",
    source: "",
  });
  const [tipErrors, setTipErrors] = useState({});
  const [tipSaving, setTipSaving] = useState(false);

  // App Help Modal
  const [helpModal, setHelpModal] = useState({ open: false, editing: null });
  const [helpForm, setHelpForm] = useState({ title: "", body: "", keywords: "" });
  const [helpErrors, setHelpErrors] = useState({});
  const [helpSaving, setHelpSaving] = useState(false);

  // Shared Delete Confirm Modal
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchItems = useCallback(
    async (overridePage) => {
      setItemsLoading(true);
      try {
        const res = await getCommunityItems({
          type: typeFilter,
          status: statusFilter,
          page: overridePage ?? itemsPage,
        });
        setItems(res?.data || []);
        setItemsMeta(res?.meta || { page: 1, per_page: 10, total: 0, last_page: 1 });
        setError("");
      } catch (err) {
        setError(err?.message || "Unable to load community items.");
      } finally {
        setItemsLoading(false);
      }
    },
    [typeFilter, statusFilter, itemsPage],
  );

  const fetchCenters = useCallback(async () => {
    setCentersLoading(true);
    try {
      const res = await getEvacuationCenters();
      setCenters(res?.data || []);
      setError("");
    } catch (err) {
      setError(err?.message || "Unable to load evacuation centers.");
    } finally {
      setCentersLoading(false);
    }
  }, []);

  const fetchContacts = useCallback(async () => {
    setContactsLoading(true);
    try {
      const res = await getEmergencyContacts();
      setContacts(res?.data || []);
      setError("");
    } catch (err) {
      setError(err?.message || "Unable to load emergency contacts.");
    } finally {
      setContactsLoading(false);
    }
  }, []);

  const fetchTips = useCallback(async () => {
    setTipsLoading(true);
    try {
      const res = await getPreparednessTips();
      setTips(res?.data || []);
      setError("");
    } catch (err) {
      setError(err?.message || "Unable to load preparedness tips.");
    } finally {
      setTipsLoading(false);
    }
  }, []);

  const fetchHelpEntries = useCallback(async () => {
    setHelpLoading(true);
    try {
      const res = await getAppHelpEntries();
      setHelpEntries(res?.data || []);
      setError("");
    } catch (err) {
      setError(err?.message || "Unable to load app help entries.");
    } finally {
      setHelpLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!hasAccess) return undefined;
    let active = true;
    (async () => {
      if (activeTab === "items") {
        try {
          const res = await getCommunityItems({ type: typeFilter, status: statusFilter, page: itemsPage });
          if (active) {
            setItems(res?.data || []);
            setItemsMeta(res?.meta || { page: 1, per_page: 10, total: 0, last_page: 1 });
            setError("");
          }
        } catch (err) {
          if (active) setError(err?.message || "Unable to load community items.");
        } finally {
          if (active) setItemsLoading(false);
        }
      } else if (activeTab === "centers") {
        try {
          const res = await getEvacuationCenters();
          if (active) {
            setCenters(res?.data || []);
            setError("");
          }
        } catch (err) {
          if (active) setError(err?.message || "Unable to load evacuation centers.");
        } finally {
          if (active) setCentersLoading(false);
        }
      } else if (activeTab === "contacts") {
        try {
          const res = await getEmergencyContacts();
          if (active) {
            setContacts(res?.data || []);
            setError("");
          }
        } catch (err) {
          if (active) setError(err?.message || "Unable to load emergency contacts.");
        } finally {
          if (active) setContactsLoading(false);
        }
      } else if (activeTab === "tips") {
        try {
          const res = await getPreparednessTips();
          if (active) {
            setTips(res?.data || []);
            setError("");
          }
        } catch (err) {
          if (active) setError(err?.message || "Unable to load preparedness tips.");
        } finally {
          if (active) setTipsLoading(false);
        }
      } else if (activeTab === "app_help") {
        try {
          const res = await getAppHelpEntries();
          if (active) {
            setHelpEntries(res?.data || []);
            setError("");
          }
        } catch (err) {
          if (active) setError(err?.message || "Unable to load app help entries.");
        } finally {
          if (active) setHelpLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [hasAccess, activeTab, typeFilter, statusFilter, itemsPage]);

  if (!hasAccess) {
    return (
      <NoAccess
        title="Community publishing restricted"
        description="Your account does not have the community_publishing permission required to manage advisories, evacuation centers, emergency contacts, or preparedness tips."
      />
    );
  }

  function handleTabChange(nextTab) {
    setActiveTab(nextTab);
    setError("");
    if (nextTab === "items") setItemsLoading(true);
    if (nextTab === "centers") setCentersLoading(true);
    if (nextTab === "contacts") setContactsLoading(true);
    if (nextTab === "tips") setTipsLoading(true);
    if (nextTab === "app_help") setHelpLoading(true);
  }

  // ---- Community Items Handlers ----
  function openCreateItemModal() {
    setItemForm({ type: "announcement", title: "", body: "" });
    setItemErrors({});
    setItemModal({ open: true, editing: null });
  }

  function openEditItemModal(item) {
    setItemForm({ type: item.type || "announcement", title: item.title || "", body: item.body || "" });
    setItemErrors({});
    setItemModal({ open: true, editing: item });
  }

  async function handleSaveItem(event) {
    event.preventDefault();
    const errs = {};
    if (!itemForm.title.trim()) errs.title = "Title is required.";
    else if (itemForm.title.trim().length > 150) errs.title = "Title must be 150 characters or fewer.";
    if (!itemForm.body.trim()) errs.body = "Message body is required.";
    if (Object.keys(errs).length) {
      setItemErrors(errs);
      return;
    }

    setItemSaving(true);
    setItemErrors({});
    setFeedback(null);
    try {
      if (itemModal.editing) {
        const res = await updateCommunityItem(itemModal.editing.id, itemForm);
        setFeedback({ type: "success", text: res?.message || "Community item updated." });
      } else {
        const res = await createCommunityItem(itemForm);
        setFeedback({ type: "success", text: res?.message || "Community item saved as draft." });
      }
      setItemModal({ open: false, editing: null });
      await fetchItems(1);
      setItemsPage(1);
    } catch (err) {
      if (err?.errors) {
        setItemErrors({
          type: err.errors.type?.[0],
          title: err.errors.title?.[0],
          body: err.errors.body?.[0],
        });
      }
      setFeedback({ type: "error", text: err?.message || "Unable to save community item." });
    } finally {
      setItemSaving(false);
    }
  }

  async function handlePublishItem(item) {
    setItemActionId(item.id);
    setFeedback(null);
    try {
      const res = await publishCommunityItem(item.id);
      setFeedback({ type: "success", text: res?.message || `Published "${item.title}".` });
      await fetchItems();
    } catch (err) {
      setFeedback({ type: "error", text: err?.message || "Unable to publish item." });
    } finally {
      setItemActionId(null);
    }
  }

  async function handleArchiveItem(item) {
    setItemActionId(item.id);
    setFeedback(null);
    try {
      const res = await archiveCommunityItem(item.id);
      setFeedback({ type: "success", text: res?.message || `Archived "${item.title}".` });
      await fetchItems();
    } catch (err) {
      setFeedback({ type: "error", text: err?.message || "Unable to archive item." });
    } finally {
      setItemActionId(null);
    }
  }

  // ---- Evacuation Centers Handlers ----
  function openCenterModal(editing = null) {
    setCenterForm(
      editing
        ? {
            name: editing.name || "",
            address: editing.address || "",
            status: editing.status || "open",
            capacity_summary: editing.capacity_summary || "",
            phone_number: editing.phone_number || "",
            notes: editing.notes || "",
          }
        : {
            name: "",
            address: "",
            status: "open",
            capacity_summary: "",
            phone_number: "",
            notes: "",
          },
    );
    setCenterErrors({});
    setCenterModal({ open: true, editing });
  }

  async function handleSaveCenter(event) {
    event.preventDefault();
    const errs = {};
    if (!centerForm.name.trim()) errs.name = "Center name is required.";
    if (!centerForm.address.trim()) errs.address = "Address is required.";
    if (Object.keys(errs).length) {
      setCenterErrors(errs);
      return;
    }

    setCenterSaving(true);
    setCenterErrors({});
    setFeedback(null);
    try {
      if (centerModal.editing) {
        const res = await updateEvacuationCenter(centerModal.editing.id, centerForm);
        setFeedback({ type: "success", text: res?.message || "Evacuation center updated." });
      } else {
        const res = await createEvacuationCenter(centerForm);
        setFeedback({ type: "success", text: res?.message || "Evacuation center added." });
      }
      setCenterModal({ open: false, editing: null });
      await fetchCenters();
    } catch (err) {
      if (err?.errors) {
        setCenterErrors({
          name: err.errors.name?.[0],
          address: err.errors.address?.[0],
          notes: err.errors.notes?.[0],
        });
      }
      setFeedback({ type: "error", text: err?.message || "Unable to save evacuation center." });
    } finally {
      setCenterSaving(false);
    }
  }

  // ---- Emergency Contacts Handlers ----
  function openContactModal(editing = null) {
    setContactForm(
      editing
        ? {
            name: editing.name || "",
            phone_number: editing.phone_number || "",
            category: editing.category || "",
            hours: editing.hours || "",
            is_primary: Boolean(editing.is_primary),
          }
        : { name: "", phone_number: "", category: "", hours: "", is_primary: false },
    );
    setContactErrors({});
    setContactModal({ open: true, editing });
  }

  async function handleSaveContact(event) {
    event.preventDefault();
    const errs = {};
    if (!contactForm.name.trim()) errs.name = "Agency or contact name is required.";
    if (!contactForm.phone_number.trim()) errs.phone_number = "Phone number is required.";
    if (Object.keys(errs).length) {
      setContactErrors(errs);
      return;
    }

    setContactSaving(true);
    setContactErrors({});
    setFeedback(null);
    try {
      if (contactModal.editing) {
        const res = await updateEmergencyContact(contactModal.editing.id, contactForm);
        setFeedback({ type: "success", text: res?.message || "Emergency contact updated." });
      } else {
        const res = await createEmergencyContact(contactForm);
        setFeedback({ type: "success", text: res?.message || "Emergency contact added." });
      }
      setContactModal({ open: false, editing: null });
      await fetchContacts();
    } catch (err) {
      if (err?.errors) {
        setContactErrors({
          name: err.errors.name?.[0],
          phone_number: err.errors.phone_number?.[0],
          category: err.errors.category?.[0],
        });
      }
      setFeedback({ type: "error", text: err?.message || "Unable to save emergency contact." });
    } finally {
      setContactSaving(false);
    }
  }

  // ---- Preparedness Tips Handlers ----
  function openTipModal(editing = null) {
    setTipForm(
      editing
        ? {
            title: editing.title || "",
            body: editing.body || "",
            keywords: editing.keywords || "",
            badge: editing.badge || "",
            phase: editing.phase || "",
            hazard: editing.hazard || "",
            checklistText: Array.isArray(editing.checklist) ? editing.checklist.join("\n") : "",
            source: editing.source || "",
          }
        : {
            title: "",
            body: "",
            keywords: "",
            badge: "",
            phase: "",
            hazard: "",
            checklistText: "",
            source: "BDRRMC Santolan",
          },
    );
    setTipErrors({});
    setTipModal({ open: true, editing });
  }

  async function handleSaveTip(event) {
    event.preventDefault();
    const errs = {};
    if (!tipForm.title.trim()) errs.title = "Tip title is required.";
    if (!tipForm.body.trim()) errs.body = "Guidance body is required.";
    if (tipForm.keywords.trim().length > 500) {
      errs.keywords = "Keywords must be 500 characters or fewer.";
    }
    const checklistLines = String(tipForm.checklistText || "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (checklistLines.length > 20) {
      errs.checklist = "Checklist can have at most 20 items.";
    }
    if (Object.keys(errs).length) {
      setTipErrors(errs);
      return;
    }

    const payload = {
      title: tipForm.title,
      body: tipForm.body,
      keywords: tipForm.keywords,
      badge: tipForm.badge,
      phase: tipForm.phase,
      hazard: tipForm.hazard,
      checklist: checklistLines,
      source: tipForm.source,
    };

    setTipSaving(true);
    setTipErrors({});
    setFeedback(null);
    try {
      if (tipModal.editing) {
        const res = await updatePreparednessTip(tipModal.editing.id, payload);
        setFeedback({ type: "success", text: res?.message || "Preparedness tip updated." });
      } else {
        const res = await createPreparednessTip(payload);
        setFeedback({ type: "success", text: res?.message || "Preparedness tip added." });
      }
      setTipModal({ open: false, editing: null });
      await fetchTips();
    } catch (err) {
      if (err?.errors) {
        setTipErrors({
          title: err.errors.title?.[0],
          body: err.errors.body?.[0],
          keywords: err.errors.keywords?.[0],
          badge: err.errors.badge?.[0],
          phase: err.errors.phase?.[0],
          hazard: err.errors.hazard?.[0],
          checklist: err.errors.checklist?.[0],
          source: err.errors.source?.[0],
        });
      }
      setFeedback({ type: "error", text: err?.message || "Unable to save preparedness tip." });
    } finally {
      setTipSaving(false);
    }
  }

  // ---- App Help Entries Handlers (Guide) ----
  function openHelpModal(editing = null) {
    setHelpForm(
      editing
        ? {
            title: editing.title || "",
            body: editing.body || "",
            keywords: editing.keywords || "",
          }
        : { title: "", body: "", keywords: "" },
    );
    setHelpErrors({});
    setHelpModal({ open: true, editing });
  }

  async function handleSaveHelp(event) {
    event.preventDefault();
    const errs = {};
    if (!helpForm.title.trim()) errs.title = "Help topic title is required.";
    if (!helpForm.body.trim()) errs.body = "Help instructions are required.";
    if (helpForm.keywords.trim().length > 500) {
      errs.keywords = "Keywords must be 500 characters or fewer.";
    }
    if (Object.keys(errs).length) {
      setHelpErrors(errs);
      return;
    }

    setHelpSaving(true);
    setHelpErrors({});
    setFeedback(null);
    try {
      if (helpModal.editing) {
        const res = await updateAppHelpEntry(helpModal.editing.id, helpForm);
        setFeedback({ type: "success", text: res?.message || "App help entry updated." });
      } else {
        const res = await createAppHelpEntry(helpForm);
        setFeedback({ type: "success", text: res?.message || "App help entry added." });
      }
      setHelpModal({ open: false, editing: null });
      await fetchHelpEntries();
    } catch (err) {
      if (err?.errors) {
        setHelpErrors({
          title: err.errors.title?.[0],
          body: err.errors.body?.[0],
          keywords: err.errors.keywords?.[0],
        });
      }
      setFeedback({ type: "error", text: err?.message || "Unable to save app help entry." });
    } finally {
      setHelpSaving(false);
    }
  }

  // ---- Shared Delete Handler ----
  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setFeedback(null);
    try {
      if (deleteTarget.kind === "center") {
        const res = await deleteEvacuationCenter(deleteTarget.id);
        setFeedback({ type: "success", text: res?.message || "Evacuation center deleted." });
        await fetchCenters();
      } else if (deleteTarget.kind === "contact") {
        const res = await deleteEmergencyContact(deleteTarget.id);
        setFeedback({ type: "success", text: res?.message || "Emergency contact deleted." });
        await fetchContacts();
      } else if (deleteTarget.kind === "tip") {
        const res = await deletePreparednessTip(deleteTarget.id);
        setFeedback({ type: "success", text: res?.message || "Preparedness tip deleted." });
        await fetchTips();
      } else if (deleteTarget.kind === "app_help") {
        const res = await deleteAppHelpEntry(deleteTarget.id);
        setFeedback({ type: "success", text: res?.message || "App help entry deleted." });
        await fetchHelpEntries();
      }
      setDeleteTarget(null);
    } catch (err) {
      setFeedback({ type: "error", text: err?.message || "Unable to delete record." });
    } finally {
      setDeleting(false);
    }
  }

  // ---- Table Columns ----
  const centerColumns = [
    { key: "name", label: "Center name", render: (val) => <strong>{val}</strong> },
    {
      key: "status",
      label: "Status",
      render: (val) => (
        <Badge variant={getCenterStatusVariant(val || "open")}>
          {(val || "open").toUpperCase()}
        </Badge>
      ),
    },
    { key: "address", label: "Address" },
    {
      key: "capacity_summary",
      label: "Capacity & phone",
      render: (val, row) => (
        <span className={styles.notesCell}>
          {[val, row.phone_number].filter(Boolean).join(" · ") || "—"}
        </span>
      ),
    },
    {
      key: "notes",
      label: "Notes",
      render: (val) => <span className={styles.notesCell}>{val || "—"}</span>,
    },
    {
      key: "updated_at",
      label: "Updated",
      render: (val) => <span className={styles.dateCell}>{formatDateTime(val)}</span>,
    },
    {
      key: "actions",
      label: "Actions",
      stickyRight: true,
      render: (_, row) => (
        <div className={styles.rowActions}>
          <Button size="small" variant="secondary" onClick={() => openCenterModal(row)}>Edit</Button>
          <Button
            size="small"
            variant="danger"
            onClick={() => setDeleteTarget({ kind: "center", id: row.id, label: row.name })}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  const contactColumns = [
    {
      key: "name",
      label: "Agency / Contact",
      render: (val, row) => (
        <div className={styles.rowActions}>
          <strong>{val}</strong>
          {row.is_primary && <Badge variant="danger">Primary</Badge>}
        </div>
      ),
    },
    {
      key: "phone_number",
      label: "Hotline number",
      render: (val) => <code className={styles.phoneCode}>{val}</code>,
    },
    {
      key: "category",
      label: "Category",
      render: (val) => (val ? <Badge variant="primary">{val}</Badge> : "—"),
    },
    {
      key: "hours",
      label: "Hours",
      render: (val) => <span className={styles.dateCell}>{val || "—"}</span>,
    },
    {
      key: "updated_at",
      label: "Updated",
      render: (val) => <span className={styles.dateCell}>{formatDateTime(val)}</span>,
    },
    {
      key: "actions",
      label: "Actions",
      stickyRight: true,
      render: (_, row) => (
        <div className={styles.rowActions}>
          <Button size="small" variant="secondary" onClick={() => openContactModal(row)}>Edit</Button>
          <Button
            size="small"
            variant="danger"
            onClick={() => setDeleteTarget({ kind: "contact", id: row.id, label: row.name })}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  const tipColumns = [
    {
      key: "title",
      label: "Tip title",
      render: (val, row) => (
        <div>
          <strong>{val}</strong>
          <div className={styles.keywordList} style={{ marginTop: 4 }}>
            {row.badge && <Badge variant="primary">{row.badge}</Badge>}
            {row.phase && <Badge variant="warning">{row.phase}</Badge>}
            {row.hazard && <Badge variant="neutral">{row.hazard}</Badge>}
            {Array.isArray(row.checklist) && row.checklist.length > 0 && (
              <Badge variant="success">{row.checklist.length} checklist items</Badge>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "body",
      label: "Guidance",
      render: (val) => <span className={styles.notesCell}>{val}</span>,
    },
    {
      key: "keywords",
      label: "Keywords",
      render: (val) => {
        const tags = String(val || "")
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);
        if (!tags.length) return <span className={styles.dateCell}>—</span>;
        return (
          <div className={styles.keywordList}>
            {tags.slice(0, 5).map((tag, idx) => (
              <span key={`${tag}-${idx}`} className={styles.keywordChip}>{tag}</span>
            ))}
            {tags.length > 5 && (
              <span className={styles.keywordMore}>+{tags.length - 5}</span>
            )}
          </div>
        );
      },
    },
    {
      key: "source",
      label: "Source",
      render: (val) => (val ? <Badge variant="neutral">{val}</Badge> : "—"),
    },
    {
      key: "updated_at",
      label: "Updated",
      render: (val) => <span className={styles.dateCell}>{formatDateTime(val)}</span>,
    },
    {
      key: "actions",
      label: "Actions",
      stickyRight: true,
      render: (_, row) => (
        <div className={styles.rowActions}>
          <Button size="small" variant="secondary" onClick={() => openTipModal(row)}>Edit</Button>
          <Button
            size="small"
            variant="danger"
            onClick={() => setDeleteTarget({ kind: "tip", id: row.id, label: row.title })}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  const helpColumns = [
    { key: "title", label: "Help topic", render: (val) => <strong>{val}</strong> },
    {
      key: "body",
      label: "Guide answer / steps",
      render: (val) => <span className={styles.notesCell}>{val}</span>,
    },
    {
      key: "keywords",
      label: "Keywords",
      render: (val) => {
        const tags = String(val || "")
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);
        if (!tags.length) return <span className={styles.dateCell}>—</span>;
        return (
          <div className={styles.keywordList}>
            {tags.slice(0, 5).map((tag, idx) => (
              <span key={`${tag}-${idx}`} className={styles.keywordChip}>{tag}</span>
            ))}
            {tags.length > 5 && (
              <span className={styles.keywordMore}>+{tags.length - 5}</span>
            )}
          </div>
        );
      },
    },
    {
      key: "updated_at",
      label: "Updated",
      render: (val) => <span className={styles.dateCell}>{formatDateTime(val)}</span>,
    },
    {
      key: "actions",
      label: "Actions",
      stickyRight: true,
      render: (_, row) => (
        <div className={styles.rowActions}>
          <Button size="small" variant="secondary" onClick={() => openHelpModal(row)}>Edit</Button>
          <Button
            size="small"
            variant="danger"
            onClick={() => setDeleteTarget({ kind: "app_help", id: row.id, label: row.title })}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  function renderPrimaryAction() {
    if (activeTab === "items") {
      return (
        <Button leadingIcon={<Icon name="plus" className={styles.btnIcon} />} onClick={openCreateItemModal}>
          Create information
        </Button>
      );
    }
    if (activeTab === "centers") {
      return (
        <Button leadingIcon={<Icon name="plus" className={styles.btnIcon} />} onClick={() => openCenterModal(null)}>
          Add evacuation center
        </Button>
      );
    }
    if (activeTab === "contacts") {
      return (
        <Button leadingIcon={<Icon name="plus" className={styles.btnIcon} />} onClick={() => openContactModal(null)}>
          Add emergency contact
        </Button>
      );
    }
    if (activeTab === "app_help") {
      return (
        <Button leadingIcon={<Icon name="plus" className={styles.btnIcon} />} onClick={() => openHelpModal(null)}>
          Add app help entry
        </Button>
      );
    }
    return (
      <Button leadingIcon={<Icon name="plus" className={styles.btnIcon} />} onClick={() => openTipModal(null)}>
        Add preparedness tip
      </Button>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <div>
          <h1>Community information management</h1>
          <p>Publish announcements and alerts, and maintain Barangay Santolan evacuation centers, hotlines, and preparedness tips.</p>
        </div>
        {renderPrimaryAction()}
      </div>

      <div className={styles.tabBar} role="tablist" aria-label="Community management sections">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`${styles.tabBtn} ${isActive ? styles.tabBtnActive : ""}`}
              onClick={() => handleTabChange(tab.id)}
            >
              <Icon name={tab.icon} className={styles.tabIcon} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`${styles.feedback} ${feedback.type === "error" ? styles.feedbackError : styles.feedbackSuccess}`}
          role="status"
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss message">×</button>
        </div>
      )}

      {error && (
        <div className={`${styles.feedback} ${styles.feedbackError}`} role="alert">
          <span>{error}</span>
        </div>
      )}

      {/* TAB 1: Announcements & Alerts */}
      {activeTab === "items" && (
        <div className={styles.tabPanel}>
          <Card>
            <div className={styles.itemFilters}>
              <Select
                label="Type"
                options={ITEM_TYPE_FILTER_OPTIONS}
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setItemsPage(1);
                  setItemsLoading(true);
                }}
              />
              <Select
                label="Status"
                options={ITEM_STATUS_FILTER_OPTIONS}
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setItemsPage(1);
                  setItemsLoading(true);
                }}
              />
            </div>
          </Card>

          {itemsLoading ? (
            <Card>
              <p className={styles.loadingState}>Loading announcements and alerts…</p>
            </Card>
          ) : items.length === 0 ? (
            <Card>
              <p className={styles.emptyState}>No community items match the selected filters.</p>
            </Card>
          ) : (
            <div className={styles.itemsGrid}>
              {items.map((item) => {
                const typeMeta = getItemTypeMeta(item.type);
                const statusMeta = getItemStatusMeta(item.status);
                const isBusy = itemActionId === item.id;
                const authorLabel =
                  item.published_by_name ||
                  (item.published_by ? `Admin #${item.published_by}` : "Draft author");
                const timestamp = item.published_at || item.updated_at || item.created_at;

                return (
                  <Card key={item.id} className={styles.itemCard}>
                    <div className={styles.itemTop}>
                      <span className={`${styles.typeTag} ${styles[`type_${typeMeta.tone}`]}`}>
                        <Icon name="community" className={styles.typeIcon} />
                        <span>{typeMeta.label}</span>
                      </span>
                      <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                    </div>

                    <h2 className={styles.itemTitle}>{item.title}</h2>
                    <p className={styles.itemBody}>{item.body}</p>

                    <div className={styles.itemMeta}>
                      <span>{authorLabel}</span>
                      <span>{formatDateTime(timestamp)}</span>
                    </div>

                    <div className={styles.itemActions}>
                      {item.status === "draft" && (
                        <Button
                          size="small"
                          onClick={() => handlePublishItem(item)}
                          disabled={isBusy}
                          className={styles.fullBtn}
                        >
                          {isBusy ? "Publishing…" : "Publish now"}
                        </Button>
                      )}
                      {item.status === "published" && (
                        <Button
                          size="small"
                          variant="secondary"
                          onClick={() => handleArchiveItem(item)}
                          disabled={isBusy}
                          className={styles.fullBtn}
                        >
                          {isBusy ? "Archiving…" : "Archive"}
                        </Button>
                      )}
                      {item.status !== "archived" && (
                        <Button
                          size="small"
                          variant="secondary"
                          onClick={() => openEditItemModal(item)}
                          disabled={isBusy}
                        >
                          Edit
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {itemsMeta.last_page > 1 && (
            <div className={styles.pagination}>
              <span className={styles.pageMeta}>
                Page {itemsMeta.page} of {itemsMeta.last_page} ({itemsMeta.total} total)
              </span>
              <div className={styles.pageButtons}>
                <Button
                  size="small"
                  variant="secondary"
                  disabled={itemsLoading || itemsMeta.page <= 1}
                  onClick={() => {
                    setItemsPage((p) => Math.max(1, p - 1));
                    setItemsLoading(true);
                  }}
                >
                  Previous
                </Button>
                <Button
                  size="small"
                  variant="secondary"
                  disabled={itemsLoading || itemsMeta.page >= itemsMeta.last_page}
                  onClick={() => {
                    setItemsPage((p) => Math.min(itemsMeta.last_page, p + 1));
                    setItemsLoading(true);
                  }}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Evacuation Centers */}
      {activeTab === "centers" && (
        <Card
          title="Evacuation centers"
          subtitle="Designated Barangay Santolan evacuation sites visible in the volunteer mobile app"
        >
          {centersLoading ? (
            <p className={styles.loadingState}>Loading evacuation centers…</p>
          ) : (
            <Table
              columns={centerColumns}
              rows={centers}
              emptyMessage="No evacuation centers added yet."
            />
          )}
        </Card>
      )}

      {/* TAB 3: Emergency Directory */}
      {activeTab === "contacts" && (
        <Card
          title="Emergency directory"
          subtitle="Verified 24/7 Barangay Santolan, Pasig City, fire, medical, and police hotlines"
        >
          {contactsLoading ? (
            <p className={styles.loadingState}>Loading emergency contacts…</p>
          ) : (
            <Table
              columns={contactColumns}
              rows={contacts}
              emptyMessage="No emergency contacts added yet."
            />
          )}
        </Card>
      )}

      {/* TAB 4: Preparedness Tips */}
      {activeTab === "tips" && (
        <Card
          title="Preparedness tips"
          subtitle="Actionable safety checklists and disaster guidance displayed in the mobile Guide"
        >
          {tipsLoading ? (
            <p className={styles.loadingState}>Loading preparedness tips…</p>
          ) : (
            <Table
              columns={tipColumns}
              rows={tips}
              emptyMessage="No preparedness tips added yet."
            />
          )}
        </Card>
      )}

      {/* TAB 5: App Help Entries (E-Sagip Guide) */}
      {activeTab === "app_help" && (
        <Card
          title="App help entries (E-Sagip Guide)"
          subtitle="Manage how-to guides and FAQ answers used by the E-Sagip Guide assistant in the mobile app"
        >
          {helpLoading ? (
            <p className={styles.loadingState}>Loading app help entries…</p>
          ) : (
            <Table
              columns={helpColumns}
              rows={helpEntries}
              emptyMessage="No app help entries added yet."
            />
          )}
        </Card>
      )}

      {/* MODAL: Create / Edit Community Item */}
      <Modal
        open={itemModal.open}
        onClose={() => !itemSaving && setItemModal({ open: false, editing: null })}
        title={itemModal.editing ? "Edit community information" : "Create community information"}
        subtitle="Draft or update an announcement, advisory, or emergency alert."
        icon={<Icon name="community" />}
      >
        <form className={styles.modalForm} onSubmit={handleSaveItem} noValidate>
          <Select
            label="Information type"
            options={ITEM_TYPE_OPTIONS}
            value={itemForm.type}
            onChange={(e) => setItemForm((f) => ({ ...f, type: e.target.value }))}
          />
          {itemErrors.type && <span className={styles.fieldError}>{itemErrors.type}</span>}

          <Input
            label={`Title (${itemForm.title.length}/150)`}
            maxLength={150}
            placeholder="e.g. Orange Rainfall Warning"
            value={itemForm.title}
            error={itemErrors.title}
            onChange={(e) => setItemForm((f) => ({ ...f, title: e.target.value }))}
          />

          <div className={styles.textareaField}>
            <label htmlFor="community-item-body">Message</label>
            <textarea
              id="community-item-body"
              rows={5}
              placeholder="Write the full announcement, advisory, or emergency alert details..."
              value={itemForm.body}
              onChange={(e) => setItemForm((f) => ({ ...f, body: e.target.value }))}
              className={itemErrors.body ? styles.invalidInput : ""}
            />
            {itemErrors.body && <span className={styles.fieldError}>{itemErrors.body}</span>}
          </div>

          <div className={styles.modalActions}>
            <Button
              variant="secondary"
              onClick={() => setItemModal({ open: false, editing: null })}
              disabled={itemSaving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={itemSaving}>
              {itemSaving ? "Saving…" : itemModal.editing ? "Save changes" : "Save as draft"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Add / Edit Evacuation Center */}
      <Modal
        open={centerModal.open}
        onClose={() => !centerSaving && setCenterModal({ open: false, editing: null })}
        title={centerModal.editing ? "Edit evacuation center" : "Add evacuation center"}
        subtitle="Register or update a Barangay Santolan evacuation site visible to volunteers."
        icon={<Icon name="pin" />}
      >
        <form className={styles.modalForm} onSubmit={handleSaveCenter} noValidate>
          <Input
            label="Center name"
            placeholder="e.g. Santolan Elementary School"
            value={centerForm.name}
            error={centerErrors.name}
            onChange={(e) => setCenterForm((f) => ({ ...f, name: e.target.value }))}
          />
          <Input
            label="Address"
            placeholder="e.g. P. Burgos St., Barangay Santolan, Pasig City"
            value={centerForm.address}
            error={centerErrors.address}
            onChange={(e) => setCenterForm((f) => ({ ...f, address: e.target.value }))}
          />
          <div className={styles.twoCol}>
            <Select
              label="Center status"
              options={CENTER_STATUS_OPTIONS}
              value={centerForm.status}
              onChange={(e) => setCenterForm((f) => ({ ...f, status: e.target.value }))}
            />
            <Input
              label="Capacity summary (optional)"
              placeholder="e.g. ~400 evacuees / 80 families"
              value={centerForm.capacity_summary}
              error={centerErrors.capacity_summary}
              onChange={(e) => setCenterForm((f) => ({ ...f, capacity_summary: e.target.value }))}
            />
          </div>
          <Input
            label="Contact phone (optional)"
            placeholder="e.g. (02) 8645-1098"
            value={centerForm.phone_number}
            error={centerErrors.phone_number}
            onChange={(e) => setCenterForm((f) => ({ ...f, phone_number: e.target.value }))}
          />
          <div className={styles.textareaField}>
            <label htmlFor="center-notes">Notes (optional)</label>
            <textarea
              id="center-notes"
              rows={3}
              placeholder="Medical desk, drinking water, accessibility notes..."
              value={centerForm.notes}
              onChange={(e) => setCenterForm((f) => ({ ...f, notes: e.target.value }))}
            />
            {centerErrors.notes && <span className={styles.fieldError}>{centerErrors.notes}</span>}
          </div>
          <div className={styles.modalActions}>
            <Button
              variant="secondary"
              onClick={() => setCenterModal({ open: false, editing: null })}
              disabled={centerSaving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={centerSaving}>
              {centerSaving ? "Saving…" : centerModal.editing ? "Save changes" : "Add center"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Add / Edit Emergency Contact */}
      <Modal
        open={contactModal.open}
        onClose={() => !contactSaving && setContactModal({ open: false, editing: null })}
        title={contactModal.editing ? "Edit emergency contact" : "Add emergency contact"}
        subtitle="Publish a verified hotline to the mobile Emergency Directory."
        icon={<Icon name="phone" />}
      >
        <form className={styles.modalForm} onSubmit={handleSaveContact} noValidate>
          <Input
            label="Agency or contact name"
            placeholder="e.g. Barangay Santolan BDRRMC Hotline"
            value={contactForm.name}
            error={contactErrors.name}
            onChange={(e) => setContactForm((f) => ({ ...f, name: e.target.value }))}
          />
          <div className={styles.twoCol}>
            <Input
              label="Phone / Hotline number"
              placeholder="e.g. (02) 8645-1098 or 911"
              value={contactForm.phone_number}
              error={contactErrors.phone_number}
              onChange={(e) => setContactForm((f) => ({ ...f, phone_number: e.target.value }))}
            />
            <Input
              label="Operating hours (optional)"
              placeholder="e.g. 24/7 or 8:00 AM – 5:00 PM"
              value={contactForm.hours}
              error={contactErrors.hours}
              onChange={(e) => setContactForm((f) => ({ ...f, hours: e.target.value }))}
            />
          </div>
          <Input
            label="Category (optional)"
            list="contact-categories"
            placeholder="e.g. BDRRMC, Fire, Medical, Police"
            value={contactForm.category}
            error={contactErrors.category}
            onChange={(e) => setContactForm((f) => ({ ...f, category: e.target.value }))}
          />
          <datalist id="contact-categories">
            {CONTACT_CATEGORY_SUGGESTIONS.map((cat) => (
              <option key={cat} value={cat} />
            ))}
          </datalist>
          <label className={styles.checkboxRow}>
            <input
              type="checkbox"
              checked={Boolean(contactForm.is_primary)}
              onChange={(e) => setContactForm((f) => ({ ...f, is_primary: e.target.checked }))}
            />
            <span>Highlight as a primary emergency hotline on the mobile directory</span>
          </label>
          <div className={styles.modalActions}>
            <Button
              variant="secondary"
              onClick={() => setContactModal({ open: false, editing: null })}
              disabled={contactSaving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={contactSaving}>
              {contactSaving ? "Saving…" : contactModal.editing ? "Save changes" : "Add contact"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Add / Edit Preparedness Tip */}
      <Modal
        open={tipModal.open}
        onClose={() => !tipSaving && setTipModal({ open: false, editing: null })}
        title={tipModal.editing ? "Edit preparedness tip" : "Add preparedness tip"}
        subtitle="Author a disaster preparedness checklist item shown on the volunteer app."
        icon={<Icon name="shield" />}
        size="wide"
      >
        <form className={styles.modalForm} onSubmit={handleSaveTip} noValidate>
          <Input
            label="Tip title"
            placeholder="e.g. Prepare an Emergency Go-Bag"
            value={tipForm.title}
            error={tipErrors.title}
            onChange={(e) => setTipForm((f) => ({ ...f, title: e.target.value }))}
          />
          <div className={styles.twoCol}>
            <Select
              label="Disaster phase (optional)"
              options={TIP_PHASE_OPTIONS}
              value={tipForm.phase}
              onChange={(e) => setTipForm((f) => ({ ...f, phase: e.target.value }))}
            />
            <Input
              label="Hazard (optional)"
              placeholder="e.g. Flood, Fire, Typhoon"
              value={tipForm.hazard}
              error={tipErrors.hazard}
              onChange={(e) => setTipForm((f) => ({ ...f, hazard: e.target.value }))}
            />
          </div>
          <div className={styles.twoCol}>
            <Input
              label="Badge label (optional)"
              placeholder="e.g. Essential, Priority"
              value={tipForm.badge}
              error={tipErrors.badge}
              onChange={(e) => setTipForm((f) => ({ ...f, badge: e.target.value }))}
            />
            <Input
              label="Source (optional)"
              placeholder="e.g. BDRRMC Santolan / PAGASA"
              value={tipForm.source}
              error={tipErrors.source}
              onChange={(e) => setTipForm((f) => ({ ...f, source: e.target.value }))}
            />
          </div>
          <div className={styles.textareaField}>
            <label htmlFor="tip-body">Guidance summary</label>
            <textarea
              id="tip-body"
              rows={4}
              placeholder="Write clear, actionable preparedness steps..."
              value={tipForm.body}
              onChange={(e) => setTipForm((f) => ({ ...f, body: e.target.value }))}
              className={tipErrors.body ? styles.invalidInput : ""}
            />
            {tipErrors.body && <span className={styles.fieldError}>{tipErrors.body}</span>}
          </div>
          <div className={styles.textareaField}>
            <label htmlFor="tip-checklist">Checklist items (optional · one item per line, max 20)</label>
            <textarea
              id="tip-checklist"
              rows={3}
              placeholder={"Drinking water (3-day supply)\nFlashlight & extra batteries\nValid IDs in waterproof pouch"}
              value={tipForm.checklistText}
              onChange={(e) => setTipForm((f) => ({ ...f, checklistText: e.target.value }))}
              className={tipErrors.checklist ? styles.invalidInput : ""}
            />
            {tipErrors.checklist && <span className={styles.fieldError}>{tipErrors.checklist}</span>}
          </div>
          <div className={styles.fieldWithHint}>
            <Input
              label={`Keywords (optional · ${tipForm.keywords.length}/500)`}
              maxLength={500}
              placeholder="e.g. flood, baha, evacuate, bagyo"
              value={tipForm.keywords}
              error={tipErrors.keywords}
              onChange={(e) => setTipForm((f) => ({ ...f, keywords: e.target.value }))}
            />
            <span className={styles.fieldHint}>
              Comma-separated English or Filipino terms used by the E-Sagip Guide to match volunteer questions (max 500 characters).
            </span>
          </div>
          <div className={styles.modalActions}>
            <Button
              variant="secondary"
              onClick={() => setTipModal({ open: false, editing: null })}
              disabled={tipSaving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={tipSaving}>
              {tipSaving ? "Saving…" : tipModal.editing ? "Save changes" : "Add tip"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Add / Edit App Help Entry */}
      <Modal
        open={helpModal.open}
        onClose={() => !helpSaving && setHelpModal({ open: false, editing: null })}
        title={helpModal.editing ? "Edit app help entry" : "Add app help entry"}
        subtitle="Maintain how-to instructions used by the E-Sagip Guide chatbot."
        icon={<Icon name="logs" />}
      >
        <form className={styles.modalForm} onSubmit={handleSaveHelp} noValidate>
          <Input
            label="Help topic title"
            maxLength={255}
            placeholder="e.g. How to check in to an operation"
            value={helpForm.title}
            error={helpErrors.title}
            onChange={(e) => setHelpForm((f) => ({ ...f, title: e.target.value }))}
          />
          <div className={styles.textareaField}>
            <label htmlFor="help-body">Answer / step-by-step instructions</label>
            <textarea
              id="help-body"
              rows={5}
              placeholder="Write concise step-by-step instructions volunteers can follow in the mobile app..."
              value={helpForm.body}
              onChange={(e) => setHelpForm((f) => ({ ...f, body: e.target.value }))}
              className={helpErrors.body ? styles.invalidInput : ""}
            />
            {helpErrors.body && <span className={styles.fieldError}>{helpErrors.body}</span>}
          </div>
          <div className={styles.fieldWithHint}>
            <Input
              label={`Keywords (optional · ${helpForm.keywords.length}/500)`}
              maxLength={500}
              placeholder="e.g. check in, code, attendance, offline"
              value={helpForm.keywords}
              error={helpErrors.keywords}
              onChange={(e) => setHelpForm((f) => ({ ...f, keywords: e.target.value }))}
            />
            <span className={styles.fieldHint}>
              Comma-separated English or Filipino keywords for matching app-usage questions in E-Sagip Guide.
            </span>
          </div>
          <div className={styles.modalActions}>
            <Button
              variant="secondary"
              onClick={() => setHelpModal({ open: false, editing: null })}
              disabled={helpSaving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={helpSaving}>
              {helpSaving ? "Saving…" : helpModal.editing ? "Save changes" : "Add entry"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Delete Confirmation */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Confirm deletion"
        subtitle="This action removes the record from the volunteer mobile directory."
        icon={<Icon name="trash" />}
      >
        <div className={styles.deleteBody}>
          <p>
            Are you sure you want to delete <strong>{deleteTarget?.label}</strong>? This action cannot be undone.
          </p>
          <div className={styles.modalActions}>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleConfirmDelete} disabled={deleting}>
              {deleting ? "Deleting…" : "Delete"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
