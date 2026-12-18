import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Linking,
  Share,
  Modal,
  TextInput,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
  BackHandler,
  FlatList,
} from 'react-native';
import { Swal } from '../../../components/common/SwalModal';
import { DatePickerField } from '../../../components/common';
import { ILeadItem } from '../../leads/interfaces/lead.interface';
import { leadService } from '../../leads/services/lead.service';
import { visitService } from '../../visits/services/visit.service';
import { propertyService } from '../../properties/services/property.service';
import { dealService } from '../../deals/services/deal.service';
import { DealType, CommissionType } from '../../deals/interfaces/deal.interface';
import {
  ISiteVisitItem,
  ICreateSiteVisitPayload,
  IUpdateSiteVisitPayload,
  IRecordFeedbackPayload,
} from '../../visits/interfaces/visit.interface';
import { IPropertyItem } from '../../properties/interfaces/property.interface';
import { colors } from '../../../theme';
import { Icon } from '../../../components/common/Icon';
import { Button } from '../../../components/common/Button';
import { KeyboardAwareScrollView } from '../../../components/common';
import { AssignedUserPicker } from '../components/AssignedUserPicker';
import { useAuth } from '../../auth/hooks/useAuth';

const TIME_SLOTS = ['10:00 AM', '11:30 AM', '02:00 PM', '04:30 PM', '06:00 PM'];

// ─── Props & Types ──────────────────────────────────────────────────────────

interface LeadDetailScreenProps {
  lead: ILeadItem;
  onBack: () => void;
  onEdit: (lead: ILeadItem) => void;
  onDelete: (lead: ILeadItem) => void;
  onLeadUpdated?: (lead: ILeadItem) => void;
}

type DetailTab = 'overview' | 'visits' | 'timeline';

function formatINR(amount: number | string | undefined | null): string {
  if (amount === undefined || amount === null || isNaN(Number(amount))) return '—';
  const val = Number(amount);
  if (val >= 10000000) {
    const cr = val / 10000000;
    return `₹${cr % 1 === 0 ? cr.toFixed(0) : cr.toFixed(2)} Cr`;
  }
  if (val >= 100000) {
    const lk = val / 100000;
    return `₹${lk % 1 === 0 ? lk.toFixed(0) : lk.toFixed(2)} L`;
  }
  return `₹${val.toLocaleString('en-IN')}`;
}

function friendlyDate(dateStr: string): string {
  if (!dateStr) return '';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(dateStr);
  d.setHours(0, 0, 0, 0);
  const diff = d.getTime() - today.getTime();
  const dayMs = 86400000;
  if (diff === 0) return 'Today';
  if (diff === dayMs) return 'Tomorrow';
  if (diff === -dayMs) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
}

const STATUS_MAP: Record<string, { bg: string; text: string; label: string }> = {
  scheduled:   { bg: '#FEF3C7', text: '#B45309', label: 'SCHEDULED' },
  confirmed:   { bg: '#DCFCE7', text: '#15803D', label: 'CONFIRMED' },
  completed:   { bg: '#EFF6FF', text: '#1D4ED8', label: 'COMPLETED' },
  cancelled:   { bg: '#FEE2E2', text: '#DC2626', label: 'CANCELLED' },
  rescheduled: { bg: '#F3E8FF', text: '#7C3AED', label: 'RESCHEDULED' },
  no_show:     { bg: '#F1F5F9', text: '#64748B', label: 'NO SHOW' },
};

function getStatusBadge(status: string) {
  return STATUS_MAP[(status || '').toLowerCase()] || STATUS_MAP.scheduled;
}

function getLocalDateString(offsetDays = 0): string {
  const d = new Date();
  if (offsetDays !== 0) {
    d.setDate(d.getDate() + offsetDays);
  }
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// ─── Component ──────────────────────────────────────────────────────────────

export const LeadDetailScreen: React.FC<LeadDetailScreenProps> = ({
  lead: initialLead,
  onBack,
  onEdit,
  onDelete,
  onLeadUpdated,
}) => {
  const { user: currentUser } = useAuth();
  const currentUserName = useMemo(() => {
    return [currentUser?.firstName, currentUser?.lastName].filter(Boolean).join(' ') || 'Myself';
  }, [currentUser]);

  const [lead, setLead] = useState<ILeadItem>(initialLead);
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [isUpdatingStage, setIsUpdatingStage] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  // ── Site Visits State ──
  const [leadVisits, setLeadVisits] = useState<ISiteVisitItem[]>([]);
  const [isLoadingVisits, setIsLoadingVisits] = useState(true);
  const [propertiesList, setPropertiesList] = useState<IPropertyItem[]>([]);

  // ── Schedule Visit Modal State ──
  const [isScheduleModalVisible, setIsScheduleModalVisible] = useState(false);
  const [selectedPropertyUid, setSelectedPropertyUid] = useState<string>('');
  const [isPropertyPickerVisible, setIsPropertyPickerVisible] = useState(false);
  const [propertyPickerSearch, setPropertyPickerSearch] = useState('');
  const [scheduledDate, setScheduledDate] = useState<string>(getLocalDateString(0));
  const [scheduledTime, setScheduledTime] = useState<string>(TIME_SLOTS[0]);
  const [isCustomTime, setIsCustomTime] = useState(false);
  const [assignedAgentUid, setAssignedAgentUid] = useState<string | undefined>(
    currentUser?.uid || lead.assignedAgentUid || undefined
  );
  const [assignedAgentName, setAssignedAgentName] = useState<string>(
    currentUser?.uid ? (currentUserName || 'Myself') : (lead.assignedAgentName || '')
  );
  const [visitNotes, setVisitNotes] = useState<string>('');
  const [isSubmittingSchedule, setIsSubmittingSchedule] = useState(false);
  const [hasAttemptedSchedule, setHasAttemptedSchedule] = useState(false);

  // ── Selected Property Memo & Search Filter for Picker (like Follow-up) ──
  const selectedProperty = useMemo(() => {
    return propertiesList.find(p => p.uid === selectedPropertyUid) || null;
  }, [propertiesList, selectedPropertyUid]);

  const filteredPropertiesForPicker = useMemo(() => {
    if (!propertyPickerSearch.trim()) return propertiesList;
    const q = propertyPickerSearch.toLowerCase().trim();
    return propertiesList.filter(p => {
      const title = (p.title || '').toLowerCase();
      const bhk = (p.bhk || '').toLowerCase();
      const loc = (p.locality || '').toLowerCase();
      const city = (p.city || '').toLowerCase();
      const code = (p.propertyCode || '').toLowerCase();
      const cat = (p.propertyCategory || '').toLowerCase();
      return (
        title.includes(q) ||
        bhk.includes(q) ||
        loc.includes(q) ||
        city.includes(q) ||
        code.includes(q) ||
        cat.includes(q)
      );
    });
  }, [propertiesList, propertyPickerSearch]);

  // ── Reschedule Modal State ──
  const [isRescheduleModalVisible, setIsRescheduleModalVisible] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState<ISiteVisitItem | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState<string>('');
  const [rescheduleTime, setRescheduleTime] = useState<string>('');
  const [rescheduleNotes, setRescheduleNotes] = useState<string>('');
  const [isSubmittingReschedule, setIsSubmittingReschedule] = useState(false);

  // ── Feedback Modal State ──
  const [isFeedbackModalVisible, setIsFeedbackModalVisible] = useState(false);
  const [activeVisitForFeedback, setActiveVisitForFeedback] = useState<ISiteVisitItem | null>(null);
  const [feedbackRating, setFeedbackRating] = useState<number>(5);
  const [clientFeedbackText, setClientFeedbackText] = useState<string>('');
  const [followUpActionText, setFollowUpActionText] = useState<string>('');
  const [feedbackFollowUpDate, setFeedbackFollowUpDate] = useState<string>('');
  const [feedbackFollowUpTime, setFeedbackFollowUpTime] = useState<string>('11:00 AM');
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  // ── Derived Latest Rated Visit for Customer Interest ──
  const latestRatedVisit = useMemo(() => {
    return leadVisits.find(v => (v.status === 'completed' || Boolean(v.rating)) && Boolean(v.rating)) || null;
  }, [leadVisits]);

  // ── Touchpoint Modal State ──
  const [isLogModalVisible, setIsLogModalVisible] = useState(false);
  const [logChannel, setLogChannel] = useState<'call' | 'whatsapp' | 'email' | 'meeting' | 'other'>('call');
  const [logNote, setLogNote] = useState('');
  const [isLoggingContact, setIsLoggingContact] = useState(false);

  // ── Create Deal Modal State ──
  const [isDealModalVisible, setIsDealModalVisible] = useState(false);
  const [dealPropertyUid, setDealPropertyUid] = useState('');
  const [dealSellerName, setDealSellerName] = useState('');
  const [dealType, setDealType] = useState<DealType>('sale');
  const [dealValueText, setDealValueText] = useState('');
  const [dealCommissionType, setDealCommissionType] = useState<CommissionType>('percentage');
  const [dealCommissionRateText, setDealCommissionRateText] = useState('2.0');
  const [dealFixedCommissionText, setDealFixedCommissionText] = useState('');
  const [dealGstText, setDealGstText] = useState('0');
  const [dealAgentSplitText, setDealAgentSplitText] = useState('50');
  const [dealAgentUid, setDealAgentUid] = useState<string | undefined>(
    lead.assignedAgentUid || currentUser?.uid || undefined
  );
  const [dealAgentName, setDealAgentName] = useState<string>(
    lead.assignedAgentName || (currentUser?.uid ? currentUserName : '')
  );
  const [dealNotes, setDealNotes] = useState('');
  const [isSubmittingDeal, setIsSubmittingDeal] = useState(false);

  const selectedDealProperty = useMemo(
    () => propertiesList.find(p => p.uid === dealPropertyUid) || null,
    [propertiesList, dealPropertyUid]
  );

  const dealLivePreview = useMemo(() => {
    const val = Math.max(0, Number(dealValueText) || 0);
    const rate = Math.max(0, Number(dealCommissionRateText) || 0);
    const fixed = Math.max(0, Number(dealFixedCommissionText) || 0);
    const gstPct = Math.max(0, Number(dealGstText) || 0);
    const splitPct = Math.min(100, Math.max(0, Number(dealAgentSplitText) || 0));
    const gross = dealCommissionType === 'fixed' ? fixed : (val * rate) / 100;
    const gst = (gross * gstPct) / 100;
    const net = gross + gst;
    const agent = (gross * splitPct) / 100;
    const agency = gross - agent;
    return { gross, gst, net, agent, agency };
  }, [dealValueText, dealCommissionType, dealCommissionRateText, dealFixedCommissionText, dealGstText, dealAgentSplitText]);

  const handleOpenDealModal = () => {
    const preferredPropUid = leadVisits[0]?.propertyUid || propertiesList[0]?.uid || '';
    const prop = propertiesList.find(p => p.uid === preferredPropUid);
    setDealPropertyUid(preferredPropUid);
    setDealSellerName(prop?.ownerName || '');
    setDealType('sale');
    setDealValueText(prop?.price ? String(prop.price) : '');
    setDealCommissionType('percentage');
    setDealCommissionRateText('2.0');
    setDealFixedCommissionText('');
    setDealGstText('0');
    setDealAgentSplitText('50');
    setDealAgentUid(lead.assignedAgentUid || currentUser?.uid || undefined);
    setDealAgentName(lead.assignedAgentName || (currentUser?.uid ? currentUserName : ''));
    setDealNotes('');
    setIsDealModalVisible(true);
  };

  const handleSubmitDeal = async () => {
    if (!dealPropertyUid) {
      Swal.alert('Select Property', 'Please select a property for this deal.');
      return;
    }
    const val = Number(dealValueText);
    if (!val || val <= 0) {
      Swal.alert('Invalid Deal Value', 'Please enter a valid deal value.');
      return;
    }
    try {
      setIsSubmittingDeal(true);
      await dealService.createDeal({
        leadUid: lead.uid,
        propertyUid: dealPropertyUid,
        sellerName: dealSellerName.trim() || null,
        dealType,
        dealValue: val,
        commissionType: dealCommissionType,
        commissionRate: dealCommissionType === 'percentage' ? Number(dealCommissionRateText) || 2 : 0,
        grossCommission: dealCommissionType === 'fixed' ? Number(dealFixedCommissionText) || 0 : undefined,
        gstPercent: Number(dealGstText) || 0,
        agentSplitPercent: Number(dealAgentSplitText) || 50,
        assignedAgentUid: dealAgentUid || null,
        assignedAgentName: dealAgentName.trim() || null,
        notes: dealNotes.trim() || null,
      });
      setIsDealModalVisible(false);
      Swal.alert('Deal Created', `Deal & commission for ${lead.name} saved to Deals & Commissions.`);
    } catch (err: any) {
      Swal.alert('Error', err?.response?.data?.message || err?.message || 'Failed to create deal.');
    } finally {
      setIsSubmittingDeal(false);
    }
  };

  // ── Fetch Visits for this Lead ──
  const fetchLeadVisits = useCallback(async () => {
    try {
      setIsLoadingVisits(true);
      const res = await visitService.listVisits({
        leadUid: lead.uid,
        limit: 100,
      });
      setLeadVisits(res.data || []);
    } catch (err) {
      console.error('Failed to fetch lead visits:', err);
    } finally {
      setIsLoadingVisits(false);
    }
  }, [lead.uid]);

  // ── Load Properties for Scheduling ──
  const loadProperties = useCallback(async () => {
    try {
      const res = await propertyService.listProperties({ limit: 100 });
      const props = res.data || [];
      setPropertiesList(props);
      if (props.length > 0) {
        setSelectedPropertyUid(prev => prev || props[0].uid);
      }
    } catch (err) {
      console.error('Failed to load properties for scheduling:', err);
    }
  }, []);

  useEffect(() => {
    fetchLeadVisits();
  }, [fetchLeadVisits]);

  useEffect(() => {
    loadProperties();
  }, [loadProperties]);

  // Handle hardware back press / swipe gesture
  useEffect(() => {
    const onBackPress = () => {
      if (isPropertyPickerVisible) {
        setIsPropertyPickerVisible(false);
        return true;
      }
      if (isLogModalVisible) {
        setIsLogModalVisible(false);
        return true;
      }
      if (isFeedbackModalVisible) {
        setIsFeedbackModalVisible(false);
        return true;
      }
      if (isRescheduleModalVisible) {
        setIsRescheduleModalVisible(false);
        return true;
      }
      if (isScheduleModalVisible) {
        setIsScheduleModalVisible(false);
        return true;
      }
      if (onBack) {
        onBack();
        return true;
      }
      return false;
    };

    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [
    isPropertyPickerVisible,
    isLogModalVisible,
    isFeedbackModalVisible,
    isRescheduleModalVisible,
    isScheduleModalVisible,
    onBack,
  ]);

  // Sync assigned agent name if lead updates
  useEffect(() => {
    if (lead.assignedAgentName && !assignedAgentName) {
      setAssignedAgentName(lead.assignedAgentName);
    }
  }, [lead.assignedAgentName, assignedAgentName]);

  const PIPELINE_STAGES = [
    { key: 'new', label: 'New', number: 1 },
    { key: 'contacted', label: 'Contacted', number: 2 },
    { key: 'qualified', label: 'Qualified', number: 3 },
    { key: 'site_visit', label: 'Site Visit', number: 4 },
    { key: 'negotiation', label: 'Negotiation', number: 5 },
    { key: 'won', label: 'Won', number: 6 },
    { key: 'lost', label: 'Lost', number: 7 },
  ];

  const getPriorityStyle = (priority: string) => {
    const p = (priority || '').toLowerCase();
    if (p === 'hot') {
      return { bg: '#FEF2F2', border: '#FECACA', text: '#DC2626', label: 'HOT' };
    }
    if (p === 'warm') {
      return { bg: '#FFFBEB', border: '#FDE68A', text: '#D97706', label: 'WARM' };
    }
    return { bg: '#F0F9FF', border: '#BAE6FD', text: '#0284C7', label: 'COLD' };
  };

  const getStageStyle = (stage: string) => {
    const s = (stage || '').toLowerCase();
    if (s === 'new') return { bg: '#E0F2FE', text: '#0369A1', dot: '#0284C7' };
    if (s === 'contacted') return { bg: '#FEF3C7', text: '#B45309', dot: '#D97706' };
    if (s === 'qualified') return { bg: '#EDE9FE', text: '#6D28D9', dot: '#7C3AED' };
    if (s === 'site_visit') return { bg: '#FCE7F3', text: '#BE185D', dot: '#DB2777' };
    if (s === 'negotiation') return { bg: '#FFEDD5', text: '#C2410C', dot: '#EA580C' };
    if (s === 'won') return { bg: '#DCFCE7', text: '#15803D', dot: '#16A34A' };
    if (s === 'lost') return { bg: '#F1F5F9', text: '#64748B', dot: '#64748B' };
    return { bg: '#F1F5F9', text: '#64748B', dot: '#64748B' };
  };

  const priorityStyle = getPriorityStyle(lead.priority);
  const stageStyle = getStageStyle(lead.stage);

  // ── Quick Communication Actions ──

  const handleCall = () => {
    if (!lead.phone) {
      Swal.alert('No Phone', 'No phone number available for this lead.');
      return;
    }
    const cleanPhone = lead.phone.replace(/[^0-9+]/g, '');
    Linking.openURL(`tel:${cleanPhone}`).catch(err => console.error('Call error:', err));

    setTimeout(() => {
      setLogChannel('call');
      setIsLogModalVisible(true);
    }, 1000);
  };

  const handleWhatsApp = () => {
    if (!lead.phone) {
      Swal.alert('No Phone', 'No phone number available for this lead.');
      return;
    }
    const cleanPhone = lead.phone.replace(/[^0-9]/g, '');
    const url = `whatsapp://send?phone=${cleanPhone}`;
    Linking.canOpenURL(url)
      .then(supported => {
        if (supported) {
          Linking.openURL(url);
        } else {
          Linking.openURL(`https://wa.me/${cleanPhone}`);
        }
      })
      .catch(err => console.error('WhatsApp error:', err));

    setTimeout(() => {
      setLogChannel('whatsapp');
      setIsLogModalVisible(true);
    }, 1000);
  };

  const handleEmail = () => {
    if (!lead.email) {
      Swal.alert('No Email', 'No email address registered for this lead.');
      return;
    }
    Linking.openURL(
      `mailto:${lead.email}?subject=Regarding Your Property Requirement (${lead.leadCode || lead.name})`
    ).catch(err => console.error('Email error:', err));

    setTimeout(() => {
      setLogChannel('email');
      setIsLogModalVisible(true);
    }, 1000);
  };

  const handleShare = async () => {
    try {
      await Share.share({
        title: `Lead: ${lead.name}`,
        message: `Lead Profile: ${lead.name} (${lead.leadCode || 'LEAD'})\nPhone: ${lead.phone}\nRequirement: ${lead.bhkPreference || ''} ${lead.purpose || 'Buy'} in ${lead.preferredLocality || lead.preferredCity || ''}\nBudget: ${formatINR(lead.budgetMin)} - ${formatINR(lead.budgetMax)}`,
      });
    } catch (err) {
      console.error('Share error:', err);
    }
  };

  // ── Pipeline Stage Switcher ──

  const handleStageChange = async (newStage: string) => {
    if (newStage === lead.stage || isUpdatingStage) return;

    try {
      setIsUpdatingStage(true);
      const updated = await leadService.updateLead(lead.uid, { stage: newStage });
      setLead(updated);
      onLeadUpdated?.(updated);
    } catch (err: any) {
      console.error('Failed to update stage:', err);
      Swal.alert('Error', err?.message || 'Failed to update pipeline stage.');
    } finally {
      setIsUpdatingStage(false);
    }
  };

  // ── Touchpoint Log ──

  const handleSaveTouchpoint = async () => {
    try {
      setIsLoggingContact(true);
      const updated = await leadService.logContact(lead.uid, {
        channel: logChannel,
        note: logNote.trim() || undefined,
        contactedAt: new Date().toISOString(),
      });
      setLead(updated);
      onLeadUpdated?.(updated);
      setIsLogModalVisible(false);
      setLogNote('');
    } catch (err: any) {
      console.error('Failed to log touchpoint:', err);
      Swal.alert('Error', err?.message || 'Failed to log contact interaction.');
    } finally {
      setIsLoggingContact(false);
    }
  };

  // ── Schedule Site Visit Handlers ──

  const handleOpenScheduleModal = () => {
    setSelectedPropertyUid(propertiesList[0]?.uid || '');
    setPropertyPickerSearch('');
    setScheduledDate(getLocalDateString(0));
    setScheduledTime(TIME_SLOTS[0]);
    setIsCustomTime(false);
    setAssignedAgentUid(currentUser?.uid || lead.assignedAgentUid || undefined);
    setAssignedAgentName(currentUser?.uid ? (currentUserName || 'Myself') : (lead.assignedAgentName || ''));
    setVisitNotes('');
    setHasAttemptedSchedule(false);
    setIsScheduleModalVisible(true);
  };

  const handleConfirmScheduleVisit = async () => {
    setHasAttemptedSchedule(true);
    if (!selectedPropertyUid || !scheduledDate.trim() || !scheduledTime.trim() || !assignedAgentUid) {
      return;
    }

    try {
      setIsSubmittingSchedule(true);
      await visitService.createVisit({
        leadUid: lead.uid,
        propertyUid: selectedPropertyUid,
        scheduledDate,
        scheduledTime,
        assignedAgentUid: assignedAgentUid || undefined,
        assignedAgentName: assignedAgentName.trim() || undefined,
        notes: visitNotes.trim() || undefined,
      });

      setIsScheduleModalVisible(false);
      fetchLeadVisits();

      // If lead stage is new or contacted, auto-advance to site_visit
      if (lead.stage === 'new' || lead.stage === 'contacted') {
        const updated = await leadService.updateLead(lead.uid, { stage: 'site_visit' });
        setLead(updated);
        onLeadUpdated?.(updated);
      }

      Swal.alert(
        'Visit Scheduled!',
        `Site visit for ${lead.name} has been booked for ${friendlyDate(scheduledDate)} at ${scheduledTime}.`
      );
    } catch (err: any) {
      Swal.alert('Error', err?.response?.data?.message || err?.message || 'Could not schedule visit.');
    } finally {
      setIsSubmittingSchedule(false);
    }
  };

  // ── Visit Status & Outcome Handlers ──

  const handleUpdateVisitStatus = async (visit: ISiteVisitItem, newStatus: string) => {
    try {
      await visitService.updateStatus(visit.uid, newStatus);
      fetchLeadVisits();
    } catch (err: any) {
      Swal.alert('Error', err?.message || 'Failed to update visit status.');
    }
  };

  const handleOpenReschedule = (visit: ISiteVisitItem) => {
    setRescheduleTarget(visit);
    setRescheduleDate(visit.scheduledDate || getLocalDateString(1));
    setRescheduleTime(visit.scheduledTime || '11:00 AM');
    setRescheduleNotes(visit.notes || '');
    setIsRescheduleModalVisible(true);
  };

  const handleSubmitReschedule = async () => {
    if (!rescheduleTarget) return;
    try {
      setIsSubmittingReschedule(true);
      await visitService.updateVisit(rescheduleTarget.uid, {
        scheduledDate: rescheduleDate,
        scheduledTime: rescheduleTime,
        notes: rescheduleNotes.trim() || undefined,
        status: 'scheduled',
      });
      setIsRescheduleModalVisible(false);
      fetchLeadVisits();
      Swal.alert('Rescheduled', 'Site visit has been successfully rescheduled.');
    } catch (err: any) {
      Swal.alert('Error', err?.message || 'Failed to reschedule visit.');
    } finally {
      setIsSubmittingReschedule(false);
    }
  };

  const handleOpenFeedback = (visit: ISiteVisitItem) => {
    setActiveVisitForFeedback(visit);
    setFeedbackRating(visit.rating || 5);
    setClientFeedbackText(visit.clientFeedback || '');
    setFollowUpActionText(visit.followUpAction || 'Second Visit with Family');
    const tomorrow = new Date(Date.now() + 86400000);
    const y = tomorrow.getFullYear();
    const m = String(tomorrow.getMonth() + 1).padStart(2, '0');
    const d = String(tomorrow.getDate()).padStart(2, '0');
    setFeedbackFollowUpDate(`${y}-${m}-${d}`);
    setFeedbackFollowUpTime('11:00 AM');
    setIsFeedbackModalVisible(true);
  };

  const handleSubmitFeedback = async () => {
    if (!activeVisitForFeedback) return;
    try {
      setIsSubmittingFeedback(true);
      await visitService.recordFeedback(activeVisitForFeedback.uid, {
        rating: feedbackRating,
        clientFeedback: clientFeedbackText.trim() || undefined,
        followUpAction: followUpActionText.trim() || undefined,
        followUpDate: feedbackFollowUpDate || undefined,
        followUpTime: feedbackFollowUpTime || '11:00 AM',
        scheduleFollowUp: followUpActionText !== 'Not Interested',
      });
      setIsFeedbackModalVisible(false);
      fetchLeadVisits();
      // Auto-reload lead so contact history and priority show updated state
      leadService.getLead(lead.uid).then(updated => {
        setLead(updated);
        onLeadUpdated?.(updated);
      }).catch(() => {});
      Swal.alert('Outcome Saved', 'Site visit completed, follow-up scheduled and synced to lead history.');
    } catch (err: any) {
      Swal.alert('Error', err?.message || 'Failed to record feedback.');
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  const handleDeleteVisit = (visit: ISiteVisitItem) => {
    Swal.alert(
      'Cancel Visit',
      `Cancel the site visit on ${friendlyDate(visit.scheduledDate)}?`,
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Cancel Visit',
          style: 'destructive',
          onPress: async () => {
            try {
              await visitService.deleteVisit(visit.uid);
              fetchLeadVisits();
            } catch (err: any) {
              Swal.alert('Error', err?.message || 'Failed to delete visit.');
            }
          },
        },
      ]
    );
  };

  const getChannelBadge = (channel: string) => {
    const c = (channel || 'call').toLowerCase();
    if (c === 'whatsapp') {
      return { bg: '#DCFCE7', text: '#15803D', icon: 'whatsapp' as const, label: 'WhatsApp' };
    }
    if (c === 'email') {
      return { bg: '#EFF6FF', text: '#1D4ED8', icon: 'mail' as const, label: 'Email' };
    }
    if (c === 'meeting' || c === 'visit') {
      return { bg: '#FEF3C7', text: '#B45309', icon: 'users' as const, label: 'Meeting' };
    }
    return { bg: '#CCFBF1', text: '#0F766E', icon: 'phone' as const, label: 'Call' };
  };

  return (
    <View style={styles.container}>
      {/* ── Top Header ── */}
      <View style={styles.topHeader}>
        <TouchableOpacity
          onPress={onBack}
          style={styles.headerBackBtn}
          activeOpacity={0.7}
        >
          <Icon name="chevron-left" size={20} color="#0F172A" />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerScreenTitle}>Lead Details</Text>
        </View>

        <View style={styles.headerRightActions}>
          <TouchableOpacity
            onPress={() => setIsMenuOpen(prev => !prev)}
            style={styles.headerCircleBtn}
            activeOpacity={0.7}
          >
            <Icon name="dots-vertical" size={18} color="#0F172A" />
          </TouchableOpacity>
        </View>

        {/* ── Dropdown Menu (Edit / Delete) ── */}
        {isMenuOpen && (
          <>
            <TouchableOpacity
              style={styles.menuBackdrop}
              activeOpacity={1}
              onPress={() => setIsMenuOpen(false)}
            />
            <View style={styles.dropdownMenu}>
              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.7}
                onPress={() => {
                  setIsMenuOpen(false);
                  onEdit(lead);
                }}
              >
                <Icon name="edit" size={16} color="#0D9488" />
                <Text style={styles.menuItemText}>Edit Lead</Text>
              </TouchableOpacity>

              <View style={styles.menuDivider} />

              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.7}
                onPress={() => {
                  setIsMenuOpen(false);
                  onDelete(lead);
                }}
              >
                <Icon name="trash" size={16} color="#DC2626" />
                <Text style={[styles.menuItemText, { color: '#DC2626' }]}>Delete Lead</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* ── Lead Profile Hero Card ── */}
        <View style={styles.profileCard}>
          <View style={styles.profileHeaderRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {(lead.name || 'L').charAt(0).toUpperCase()}
              </Text>
            </View>

            <View style={styles.profileInfoCol}>
              <View style={styles.heroNameRow}>
                <Text style={styles.heroLeadName} numberOfLines={1}>{lead.name}</Text>
                <View style={[styles.headerStatusPill, { backgroundColor: stageStyle.bg }]}>
                  <View style={[styles.headerStatusDot, { backgroundColor: stageStyle.dot }]} />
                  <Text style={[styles.headerStatusText, { color: stageStyle.text }]}>
                    {(lead.stage || 'new').replace('_', ' ').toUpperCase()}
                  </Text>
                </View>
              </View>

              <View style={styles.heroMetaRow}>
                <Text style={styles.heroLeadCode}>{lead.leadCode || 'LEAD'}</Text>
                <View style={styles.headerSubDivider} />
                <View style={[styles.priorityPill, { backgroundColor: priorityStyle.bg, borderColor: priorityStyle.border }]}>
                  <Text style={[styles.priorityPillText, { color: priorityStyle.text }]}>
                    {priorityStyle.label}
                  </Text>
                </View>
                {latestRatedVisit?.rating ? (
                  <>
                    <View style={styles.headerSubDivider} />
                    <View style={styles.interestRatingHeaderPill}>
                      <Text style={styles.interestRatingHeaderPillText}>★ {latestRatedVisit.rating}/5</Text>
                    </View>
                  </>
                ) : null}
              </View>

              <View style={styles.profileContactList}>
                <TouchableOpacity
                  style={styles.profileContactRow}
                  activeOpacity={0.7}
                  onPress={handleCall}
                >
                  <Icon name="phone" size={13} color="#0D9488" />
                  <Text style={styles.leadPhoneText}>{lead.phone}</Text>
                </TouchableOpacity>

                {lead.email ? (
                  <TouchableOpacity
                    style={styles.profileContactRow}
                    activeOpacity={0.7}
                    onPress={handleEmail}
                  >
                    <Icon name="mail" size={13} color="#64748B" />
                    <Text style={styles.leadEmailText} numberOfLines={1}>{lead.email}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          </View>

          {/* Quick Action Icons Strip (including 1-tap Schedule Visit) */}
          <View style={styles.iconActionRow}>
            {/* Call */}
            <TouchableOpacity
              style={[styles.actionIconCircle, { backgroundColor: '#10B981' }]}
              onPress={handleCall}
              activeOpacity={0.8}
            >
              <Icon name="phone" size={18} color="#FFFFFF" />
            </TouchableOpacity>

            {/* WhatsApp */}
            <TouchableOpacity
              style={[styles.actionIconCircle, { backgroundColor: '#22C55E' }]}
              onPress={handleWhatsApp}
              activeOpacity={0.8}
            >
              <Icon name="whatsapp" size={19} color="#FFFFFF" />
            </TouchableOpacity>

            {/* 1-Tap Schedule Site Visit */}
            <TouchableOpacity
              style={[styles.actionIconCircle, { backgroundColor: '#0D9488' }]}
              onPress={() => {
                setActiveTab('visits');
                handleOpenScheduleModal();
              }}
              activeOpacity={0.8}
            >
              <Icon name="calendar" size={18} color="#FFFFFF" />
            </TouchableOpacity>

            {/* Email */}
            <TouchableOpacity
              style={[styles.actionIconCircle, { backgroundColor: '#3B82F6' }]}
              onPress={handleEmail}
              activeOpacity={0.8}
            >
              <Icon name="mail" size={18} color="#FFFFFF" />
            </TouchableOpacity>

            {/* Add Touchpoint / Log */}
            <TouchableOpacity
              style={[styles.actionIconCircle, { backgroundColor: '#6366F1' }]}
              onPress={() => setIsLogModalVisible(true)}
              activeOpacity={0.8}
            >
              <Icon name="plus" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Tab Bar Navigation ── */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'overview' && styles.tabItemActive]}
            onPress={() => setActiveTab('overview')}
            activeOpacity={0.7}
          >
            <Icon name="user" size={16} color={activeTab === 'overview' ? '#0D9488' : '#64748B'} />
            <Text style={[styles.tabItemText, activeTab === 'overview' && styles.tabItemTextActive]}>
              Overview
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'visits' && styles.tabItemActive]}
            onPress={() => setActiveTab('visits')}
            activeOpacity={0.7}
          >
            <Icon name="calendar" size={16} color={activeTab === 'visits' ? '#0D9488' : '#64748B'} />
            <Text style={[styles.tabItemText, activeTab === 'visits' && styles.tabItemTextActive]}>
              Site Visits
            </Text>
            {leadVisits.length > 0 && (
              <View style={[styles.tabCountBadge, activeTab === 'visits' && styles.tabCountBadgeActive]}>
                <Text style={[styles.tabCountText, activeTab === 'visits' && styles.tabCountTextActive]}>
                  {leadVisits.length}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'timeline' && styles.tabItemActive]}
            onPress={() => setActiveTab('timeline')}
            activeOpacity={0.7}
          >
            <Icon name="clock" size={16} color={activeTab === 'timeline' ? '#0D9488' : '#64748B'} />
            <Text style={[styles.tabItemText, activeTab === 'timeline' && styles.tabItemTextActive]}>
              Timeline
            </Text>
            {(lead.contactHistory?.length || 0) > 0 && (
              <View style={[styles.tabCountBadge, activeTab === 'timeline' && styles.tabCountBadgeActive]}>
                <Text style={[styles.tabCountText, activeTab === 'timeline' && styles.tabCountTextActive]}>
                  {lead.contactHistory?.length}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* ═══════════════════════════════════════════════════════════════════
            TAB 1: OVERVIEW
        ═══════════════════════════════════════════════════════════════════ */}
        {activeTab === 'overview' && (
          <View>
            {/* Pipeline Stage Stepper */}
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.cardHeaderTitle}>PIPELINE STAGE</Text>
                {isUpdatingStage && <ActivityIndicator size="small" color="#0D9488" />}
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.stepperScroll}
              >
                {PIPELINE_STAGES.map((s, idx) => {
                  const isActive = (lead.stage || 'new').toLowerCase() === s.key;
                  const currentIdx = PIPELINE_STAGES.findIndex(
                    st => st.key === (lead.stage || 'new').toLowerCase()
                  );
                  const isPast = idx < currentIdx;
                  const isLast = idx === PIPELINE_STAGES.length - 1;

                  return (
                    <View key={s.key} style={styles.stepperItemWrap}>
                      <TouchableOpacity
                        style={[
                          styles.stepperPill,
                          isActive && styles.stepperPillActive,
                          isPast && styles.stepperPillPast,
                        ]}
                        onPress={() => handleStageChange(s.key)}
                        activeOpacity={0.7}
                      >
                        <View
                          style={[
                            styles.stepperDot,
                            isActive && styles.stepperDotActive,
                            isPast && styles.stepperDotPast,
                          ]}
                        >
                          <Text
                            style={[
                              styles.stepperDotText,
                              (isActive || isPast) && styles.stepperDotTextActive,
                            ]}
                          >
                            {isPast ? '✓' : s.number}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.stepperText,
                            isActive && styles.stepperTextActive,
                            isPast && styles.stepperTextPast,
                          ]}
                        >
                          {s.label}
                        </Text>
                      </TouchableOpacity>
                      {!isLast && (
                        <View style={[
                          styles.stepperConnector,
                          (isPast || isActive) && styles.stepperConnectorDone,
                        ]} />
                      )}
                    </View>
                  );
                })}
              </ScrollView>
            </View>

            {/* Convert to Deal CTA when lead is in Negotiation or Won */}
            {['negotiation', 'won'].includes((lead.stage || '').toLowerCase()) && (
              <TouchableOpacity
                style={styles.createDealBanner}
                onPress={handleOpenDealModal}
                activeOpacity={0.85}
              >
                <View style={styles.createDealBannerLeft}>
                  <View style={styles.createDealIconWrap}>
                    <Icon name="deals" size={18} color="#FFFFFF" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.createDealBannerTitle}>
                      {(lead.stage || '').toLowerCase() === 'won' ? 'Lead Won — Create Deal' : 'Ready to Close? Create Deal'}
                    </Text>
                    <Text style={styles.createDealBannerSub}>
                      Set deal value, brokerage % & agent split
                    </Text>
                  </View>
                </View>
                <View style={styles.createDealActionPill}>
                  <Text style={styles.createDealActionText}>+ Create Deal</Text>
                </View>
              </TouchableOpacity>
            )}

            {/* CRM 3-Metric Summary */}
            <View style={styles.metricsBar}>
              <View style={styles.metricItem}>
                <Text style={styles.metricValue}>{leadVisits.length}</Text>
                <Text style={styles.metricLabel}>Site Visits</Text>
              </View>
              <View style={styles.metricDivider} />
              <View style={styles.metricItem}>
                <Text style={styles.metricValue}>{lead.contactCount || 0}</Text>
                <Text style={styles.metricLabel}>Interactions</Text>
              </View>
              <View style={styles.metricDivider} />
              <View style={styles.metricItem}>
                <Text style={styles.metricValue}>
                  {lead.source ? lead.source.replace('_', ' ').toUpperCase() : 'DIRECT'}
                </Text>
                <Text style={styles.metricLabel}>Source</Text>
              </View>
            </View>

            {/* ── Customer Interest & Site Visit Outcome Card ── */}
            <View style={styles.interestCard}>
              <View style={styles.interestCardHeader}>
                <View style={styles.interestCardHeaderLeft}>
                  <View style={styles.interestIconWrap}>
                    <Icon name="sparkle" size={16} color="#F59E0B" />
                  </View>
                  <View>
                    <Text style={styles.interestCardTitle}>CUSTOMER INTEREST</Text>
                    <Text style={styles.interestCardSub}>
                      {latestRatedVisit ? 'Based on latest site showing' : 'Site visit feedback & warmth'}
                    </Text>
                  </View>
                </View>
                {latestRatedVisit?.rating ? (
                  <View style={[
                    styles.interestBadgePill,
                    latestRatedVisit.rating >= 4 ? styles.interestBadgeHot : (latestRatedVisit.rating === 3 ? styles.interestBadgeWarm : styles.interestBadgeCold)
                  ]}>
                    <Text style={[
                      styles.interestBadgePillText,
                      latestRatedVisit.rating >= 4 ? styles.interestBadgeHotText : (latestRatedVisit.rating === 3 ? styles.interestBadgeWarmText : styles.interestBadgeColdText)
                    ]}>
                      {latestRatedVisit.rating >= 5 ? 'HOT · READY TO CLOSE' : (latestRatedVisit.rating === 4 ? 'VERY INTERESTED' : (latestRatedVisit.rating === 3 ? 'MODERATE INTEREST' : 'LOW INTEREST'))}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.interestBadgePending}>
                    <Text style={styles.interestBadgePendingText}>PENDING SHOWING</Text>
                  </View>
                )}
              </View>

              {latestRatedVisit?.rating ? (
                <View style={styles.interestCardBody}>
                  {/* Rating Score & Star Bar */}
                  <View style={styles.scoreRow}>
                    <View style={styles.scoreBigWrap}>
                      <Text style={styles.scoreBigNumber}>{latestRatedVisit.rating}.0</Text>
                      <Text style={styles.scoreMax}>/ 5.0</Text>
                    </View>
                    <View style={styles.starsAndBarWrap}>
                      <View style={styles.starsRowInline}>
                        {[1, 2, 3, 4, 5].map(st => (
                          <Text
                            key={`star-${st}`}
                            style={[styles.bigStar, st <= (latestRatedVisit.rating || 0) ? styles.bigStarOn : styles.bigStarOff]}
                          >
                            ★
                          </Text>
                        ))}
                      </View>
                      {/* Visual Interest Percentage Bar */}
                      <View style={styles.interestProgressBarBg}>
                        <View style={[styles.interestProgressBarFill, { width: `${(latestRatedVisit.rating / 5) * 100}%` }]} />
                      </View>
                    </View>
                  </View>

                  {/* Property Shown Chip */}
                  {latestRatedVisit.propertyTitle ? (
                    <View style={styles.interestPropertyChip}>
                      <Icon name="home" size={13} color="#0D9488" />
                      <Text style={styles.interestPropertyText} numberOfLines={1}>
                        {latestRatedVisit.propertyTitle} {latestRatedVisit.propertyBhk ? `· ${latestRatedVisit.propertyBhk}` : ''}
                      </Text>
                      {latestRatedVisit.scheduledDate ? (
                        <Text style={styles.interestPropertyDate}>
                          {latestRatedVisit.scheduledDate}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}

                  {/* Client Feedback Quote */}
                  {latestRatedVisit.clientFeedback ? (
                    <View style={styles.interestFeedbackQuoteBox}>
                      <Text style={styles.interestFeedbackQuoteMark}>“</Text>
                      <Text style={styles.interestFeedbackQuoteText}>
                        {latestRatedVisit.clientFeedback}
                      </Text>
                    </View>
                  ) : null}

                  {/* Follow-up Next Action Banner */}
                  {latestRatedVisit.followUpAction ? (
                    <View style={styles.interestFollowUpBanner}>
                      <Icon name="clock" size={14} color="#2563EB" />
                      <Text style={styles.interestFollowUpLabel}>Next Step:</Text>
                      <Text style={styles.interestFollowUpValue} numberOfLines={1}>
                        {latestRatedVisit.followUpAction}
                      </Text>
                      {lead.nextFollowUpDate ? (
                        <Text style={styles.interestFollowUpDateChip}>
                          Due {new Date(lead.nextFollowUpDate).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              ) : (
                <View style={styles.interestEmptyBody}>
                  <Text style={styles.interestEmptyTitle}>No showing outcome recorded yet</Text>
                  <Text style={styles.interestEmptySub}>
                    Schedule a site showing to capture the customer's interest rating (1–5★), feedback impressions, and auto-schedule next follow-ups.
                  </Text>
                  <TouchableOpacity
                    style={styles.interestEmptyScheduleBtn}
                    onPress={() => {
                      setActiveTab('visits');
                      handleOpenScheduleModal();
                    }}
                    activeOpacity={0.8}
                  >
                    <Icon name="calendar" size={14} color="#0D9488" />
                    <Text style={styles.interestEmptyScheduleBtnText}>Schedule Site Visit</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>

            {/* Requirements & Budget */}
            <View style={styles.card}>
              <Text style={styles.cardHeaderTitle}>PROPERTY REQUIREMENT</Text>

              <View style={styles.budgetCard}>
                <Text style={styles.budgetSubtitle}>ESTIMATED BUDGET</Text>
                <Text style={styles.budgetAmount}>
                  {lead.budgetMin || lead.budgetMax
                    ? `${formatINR(lead.budgetMin)} - ${formatINR(lead.budgetMax)}`
                    : 'Budget Open / Flexible'}
                </Text>
              </View>

              <View style={styles.attributesGrid}>
                <View style={styles.attrBox}>
                  <Text style={styles.attrKey}>PURPOSE</Text>
                  <Text style={styles.attrVal}>{(lead.purpose || 'Buy').toUpperCase()}</Text>
                </View>
                <View style={styles.attrBox}>
                  <Text style={styles.attrKey}>BHK</Text>
                  <Text style={styles.attrVal}>{lead.bhkPreference || 'Any BHK'}</Text>
                </View>
                <View style={styles.attrBox}>
                  <Text style={styles.attrKey}>CATEGORY</Text>
                  <Text style={styles.attrVal}>{(lead.propertyCategory || 'Residential').toUpperCase()}</Text>
                </View>
                <View style={styles.attrBox}>
                  <Text style={styles.attrKey}>SUB-TYPE</Text>
                  <Text style={styles.attrVal}>{(lead.propertySubType || 'Apartment').toUpperCase()}</Text>
                </View>
              </View>

              {(lead.preferredLocality || lead.preferredCity) && (
                <View style={styles.locationRow}>
                  <Icon name="pin" size={16} color="#0D9488" />
                  <Text style={styles.locationText}>
                    {[lead.preferredLocality, lead.preferredCity].filter(Boolean).join(', ')}
                  </Text>
                </View>
              )}
            </View>

            {/* Notes & Remarks */}
            {(lead.notes || lead.nextFollowUpDate || lead.assignedAgentName) && (
              <View style={styles.card}>
                <Text style={styles.cardHeaderTitle}>NOTES & REMARKS</Text>

                {lead.nextFollowUpDate && (
                  <View style={styles.noteRow}>
                    <Text style={styles.noteLabel}>Next Follow-up:</Text>
                    <Text style={[styles.noteValue, { color: '#D97706', fontWeight: '700' }]}>
                      {new Date(lead.nextFollowUpDate).toLocaleDateString('en-IN', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </Text>
                  </View>
                )}

                {lead.assignedAgentName && (
                  <View style={styles.noteRow}>
                    <Text style={styles.noteLabel}>Assigned Agent:</Text>
                    <Text style={styles.noteValue}>{lead.assignedAgentName}</Text>
                  </View>
                )}

                {lead.notes && (
                  <View style={styles.remarksBubble}>
                    <Text style={styles.remarksText}>{lead.notes}</Text>
                  </View>
                )}
              </View>
            )}
          </View>
        )}

        {/* ═══════════════════════════════════════════════════════════════════
            TAB 2: SITE VISITS (Direct Lead Context)
        ═══════════════════════════════════════════════════════════════════ */}
        {activeTab === 'visits' && (
          <View>
            {/* Header Strip with + Schedule Visit Button */}
            <View style={styles.visitsTabHeader}>
              <View>
                <Text style={styles.visitsTabTitle}>Site Visits</Text>
                <Text style={styles.visitsTabSub}>
                  {leadVisits.length} {leadVisits.length === 1 ? 'visit' : 'visits'} scheduled for {lead.name}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.scheduleVisitBtn}
                onPress={handleOpenScheduleModal}
                activeOpacity={0.8}
              >
                <Icon name="plus" size={14} color="#FFFFFF" />
                <Text style={styles.scheduleVisitBtnText}>Schedule Visit</Text>
              </TouchableOpacity>
            </View>

            {isLoadingVisits ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="small" color="#0D9488" />
                <Text style={styles.loadingText}>Loading site visits...</Text>
              </View>
            ) : leadVisits.length === 0 ? (
              <View style={styles.emptyVisitsCard}>
                <View style={styles.emptyIconCircle}>
                  <Icon name="calendar" size={28} color="#0D9488" />
                </View>
                <Text style={styles.emptyVisitsTitle}>No Site Visits Scheduled</Text>
                <Text style={styles.emptyVisitsSub}>
                  Book a property walkthrough directly for {lead.name} to advance them to the site visit stage.
                </Text>
                <TouchableOpacity
                  style={styles.emptyScheduleBtn}
                  onPress={handleOpenScheduleModal}
                  activeOpacity={0.8}
                >
                  <Icon name="plus" size={16} color="#FFFFFF" />
                  <Text style={styles.emptyScheduleBtnText}>Schedule First Visit</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.visitsList}>
                {leadVisits.map(visit => {
                  const statusBadge = getStatusBadge(visit.status);
                  const isCompleted = visit.status === 'completed';
                  const isScheduled = visit.status === 'scheduled';
                  const isCancelled = visit.status === 'cancelled';
                  const dateLabel = friendlyDate(visit.scheduledDate);

                  return (
                    <View key={visit.uid} style={styles.visitCard}>
                      {/* Top Row: Date, Time & Status */}
                      <View style={styles.visitCardHeader}>
                        <View style={styles.visitDateTimeRow}>
                          <View style={styles.visitDateBadge}>
                            <Icon name="calendar" size={12} color="#0D9488" />
                            <Text style={styles.visitDateBadgeText}>{dateLabel}</Text>
                          </View>
                          <View style={styles.visitTimeBadge}>
                            <Icon name="clock" size={12} color="#475569" />
                            <Text style={styles.visitTimeBadgeText}>{visit.scheduledTime || '11:00 AM'}</Text>
                          </View>
                        </View>

                        <View style={[styles.statusBadge, { backgroundColor: statusBadge.bg }]}>
                          <Text style={[styles.statusBadgeText, { color: statusBadge.text }]}>
                            {statusBadge.label}
                          </Text>
                        </View>
                      </View>

                      {/* Property Details Strip */}
                      <View style={styles.propertyStrip}>
                        <Icon name="home" size={14} color="#0D9488" />
                        <Text style={styles.propertyStripTitle} numberOfLines={1}>
                          {visit.propertyTitle}{visit.propertyBhk ? ` · ${visit.propertyBhk}` : ''}
                        </Text>
                        <Text style={styles.propertyStripLocation} numberOfLines={1}>
                          {[visit.propertyLocality, visit.propertyCity].filter(Boolean).join(', ') || '—'}
                        </Text>
                      </View>

                      {/* Agent & Rating Row */}
                      <View style={styles.metaRow}>
                        <Text style={styles.agentText} numberOfLines={1}>
                          {visit.assignedAgentName || 'Team Agent'}
                        </Text>
                        {isCompleted && visit.rating ? (
                          <View style={styles.ratingBadge}>
                            <Text style={styles.ratingStar}>★</Text>
                            <Text style={styles.ratingVal}>{visit.rating}/5</Text>
                          </View>
                        ) : visit.propertyPrice ? (
                          <Text style={styles.priceTag}>{formatINR(visit.propertyPrice)}</Text>
                        ) : null}
                      </View>

                      {/* Client Feedback Quote */}
                      {visit.clientFeedback ? (
                        <View style={styles.feedbackBox}>
                          <Text style={styles.feedbackText} numberOfLines={2}>
                            "{visit.clientFeedback}"
                          </Text>
                          {visit.followUpAction ? (
                            <Text style={styles.followUpTag}>→ {visit.followUpAction}</Text>
                          ) : null}
                        </View>
                      ) : null}

                      {/* Action Strip */}
                      {!isCancelled && (
                        <View style={styles.cardActions}>
                          {isScheduled && (
                            <TouchableOpacity
                              style={styles.actionConfirm}
                              activeOpacity={0.7}
                              onPress={() => handleUpdateVisitStatus(visit, 'confirmed')}
                            >
                              <Icon name="check" size={13} color="#059669" />
                              <Text style={styles.actionConfirmText}>Confirm</Text>
                            </TouchableOpacity>
                          )}

                          <TouchableOpacity
                            style={styles.actionPrimary}
                            activeOpacity={0.7}
                            onPress={() => handleOpenFeedback(visit)}
                          >
                            <Icon name="sparkle" size={13} color="#0D9488" />
                            <Text style={styles.actionPrimaryText}>
                              {isCompleted ? 'Outcome' : 'Outcome'}
                            </Text>
                          </TouchableOpacity>

                          {!isCompleted && (
                            <TouchableOpacity
                              style={styles.actionEdit}
                              activeOpacity={0.7}
                              onPress={() => handleOpenReschedule(visit)}
                            >
                              <Icon name="clock" size={13} color="#2563EB" />
                              <Text style={styles.actionEditText}>Reschedule</Text>
                            </TouchableOpacity>
                          )}

                          <TouchableOpacity
                            style={styles.actionDelete}
                            activeOpacity={0.7}
                            onPress={() => handleDeleteVisit(visit)}
                          >
                            <Icon name="trash" size={13} color="#DC2626" />
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        )}

        {/* ═══════════════════════════════════════════════════════════════════
            TAB 3: TIMELINE (Interaction History)
        ═══════════════════════════════════════════════════════════════════ */}
        {activeTab === 'timeline' && (
          <View style={styles.card}>
            <View style={styles.cardHeaderBetween}>
              <Text style={styles.cardHeaderTitle}>
                INTERACTION HISTORY ({lead.contactHistory?.length || 0})
              </Text>

              <TouchableOpacity
                style={styles.logIconBtn}
                onPress={() => setIsLogModalVisible(true)}
                activeOpacity={0.8}
              >
                <Icon name="plus" size={14} color="#0D9488" />
                <Text style={styles.logIconBtnText}>Log</Text>
              </TouchableOpacity>
            </View>

            {lead.contactHistory && lead.contactHistory.length > 0 ? (
              <View style={styles.timelineList}>
                {lead.contactHistory.map((item, idx) => {
                  const channel = getChannelBadge(item.channel);
                  return (
                    <View key={item.id || idx} style={styles.timelineRow}>
                      <View style={styles.timelineTrack}>
                        <View style={styles.timelineNode} />
                        {idx < lead.contactHistory.length - 1 && <View style={styles.timelineLine} />}
                      </View>

                      <View style={styles.timelineContent}>
                        <View style={styles.timelineTop}>
                          <View style={[styles.timelineBadge, { backgroundColor: channel.bg }]}>
                            <Icon name={channel.icon} size={12} color={channel.text} />
                            <Text style={[styles.timelineBadgeText, { color: channel.text }]}>
                              {channel.label}
                            </Text>
                          </View>
                          <Text style={styles.timelineDateText}>
                            {new Date(item.contactedAt).toLocaleDateString('en-IN', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </Text>
                        </View>

                        {item.note ? (
                          <View style={styles.timelineNoteCard}>
                            <Text style={styles.timelineNoteText}>"{item.note}"</Text>
                          </View>
                        ) : null}

                        {item.agentName ? (
                          <Text style={styles.timelineAgent}>By {item.agentName}</Text>
                        ) : null}
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : (
              <View style={styles.emptyTimeline}>
                <View style={styles.emptyCircle}>
                  <Icon name="clock" size={24} color="#94A3B8" />
                </View>
                <Text style={styles.emptyTitle}>No interactions recorded</Text>
                <Text style={styles.emptySub}>
                  Record a call, WhatsApp message, or meeting to keep touchpoint history.
                </Text>
              </View>
            )}
          </View>
        )}

        <View style={{ height: 24 }} />
      </ScrollView>

      {/* ═══════════════════════════════════════════════════════════════════
          MODAL: SCHEDULE SITE VISIT (With Lead Pre-Selected & Locked)
      ═══════════════════════════════════════════════════════════════════ */}
      <Modal
        visible={isScheduleModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsScheduleModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Schedule Site Visit</Text>
                <Text style={styles.modalSub}>Book a property walkthrough for {lead.name}</Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsScheduleModalVisible(false)}
                style={styles.modalCloseBtn}
                activeOpacity={0.7}
              >
                <Text style={styles.modalCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <KeyboardAwareScrollView
              showsVerticalScrollIndicator={false}
              style={styles.modalFormScroll}
              keyboardShouldPersistTaps="handled"
            >
              {/* Lead Context Card (Locked) */}
              <Text style={styles.modalFieldLabel}>CLIENT / VISITOR</Text>
              <View style={styles.leadLockCard}>
                <View style={styles.leadLockAvatar}>
                  <Text style={styles.leadLockAvatarText}>
                    {(lead.name || 'L').charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.leadLockName}>{lead.name}</Text>
                  <Text style={styles.leadLockPhone}>{lead.phone}</Text>
                  <Text style={styles.leadLockPref} numberOfLines={1}>
                    Pref: {lead.bhkPreference || 'Any BHK'} {lead.purpose || 'Buy'} · {lead.preferredLocality || lead.preferredCity || 'Any Locality'}
                  </Text>
                </View>
              </View>

              {/* Property Selector — Designed identically to Follow-up */}
              <View style={styles.formSectionHeaderRow}>
                <Text style={styles.modalFieldLabel}>SELECT PROPERTY *</Text>
                {selectedProperty && (
                  <TouchableOpacity
                    onPress={() => {
                      setPropertyPickerSearch('');
                      setIsPropertyPickerVisible(true);
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.formSectionChangeLink}>Change</Text>
                  </TouchableOpacity>
                )}
              </View>

              {selectedProperty ? (
                <View style={styles.selectedPropertyCard}>
                  <View style={styles.selectedPropertyIconWrap}>
                    <Icon name="building" size={18} color="#0D9488" />
                  </View>
                  <View style={{ flex: 1, marginRight: 6 }}>
                    <Text style={styles.selectedPropertyName} numberOfLines={1}>
                      {selectedProperty.title}
                    </Text>
                    <Text style={styles.selectedPropertySub} numberOfLines={1}>
                      {[selectedProperty.bhk, selectedProperty.locality, selectedProperty.city].filter(Boolean).join(' · ')}
                    </Text>
                    {selectedProperty.price ? (
                      <Text style={styles.selectedPropertyPrice}>
                        {formatINR(selectedProperty.price)}
                      </Text>
                    ) : null}
                  </View>
                  <View style={styles.selectedPropertyActions}>
                    <TouchableOpacity
                      style={styles.propertyActionIconBtn}
                      onPress={() => {
                        setPropertyPickerSearch('');
                        setIsPropertyPickerVisible(true);
                      }}
                      activeOpacity={0.7}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    >
                      <Icon name="edit" size={14} color="#0D9488" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.propertyActionIconBtn, { backgroundColor: '#FEE2E2', borderColor: '#FECACA' }]}
                      onPress={() => setSelectedPropertyUid('')}
                      activeOpacity={0.7}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    >
                      <Icon name="x" size={14} color="#DC2626" />
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <TouchableOpacity
                  style={[
                    styles.pickerTriggerEmpty,
                    hasAttemptedSchedule && !selectedPropertyUid && styles.pickerTriggerError,
                  ]}
                  onPress={() => {
                    setPropertyPickerSearch('');
                    setIsPropertyPickerVisible(true);
                  }}
                  activeOpacity={0.7}
                >
                  <View style={[styles.pickerTriggerIconWrap, { backgroundColor: '#F8FAFC', borderColor: '#E2E8F0' }]}>
                    <Icon name="building" size={16} color="#64748B" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pickerTriggerEmptyTitle}>Select a Property *</Text>
                    <Text style={styles.pickerTriggerEmptySub}>
                      {propertiesList.length > 0
                        ? `Choose from ${propertiesList.length} properties in catalog`
                        : 'Tap to browse and select'}
                    </Text>
                  </View>
                  <View style={styles.selectArrowWrap}>
                    <Icon name="chevron-right" size={16} color="#94A3B8" />
                  </View>
                </TouchableOpacity>
              )}
              {hasAttemptedSchedule && !selectedPropertyUid && (
                <Text style={styles.fieldError}>Please select a property</Text>
              )}

              {/* Quick Date Selector */}
              <Text style={styles.modalFieldLabel}>DATE (YYYY-MM-DD) *</Text>
              <View style={styles.quickChipsRow}>
                {[
                  { label: 'Today', val: getLocalDateString(0) },
                  { label: 'Tomorrow', val: getLocalDateString(1) },
                  { label: 'In 2 Days', val: getLocalDateString(2) },
                  { label: 'In 3 Days', val: getLocalDateString(3) },
                ].map(opt => {
                  const isSelected = scheduledDate === opt.val;
                  return (
                    <TouchableOpacity
                      key={opt.val}
                      style={[styles.quickDateChip, isSelected && styles.quickDateChipActive]}
                      onPress={() => setScheduledDate(opt.val)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.quickDateChipText, isSelected && styles.quickDateChipTextActive]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <DatePickerField
                value={scheduledDate}
                onChange={setScheduledDate}
                placeholder="Select visit date"
                accentColor="#0D9488"
              />
              {hasAttemptedSchedule && !scheduledDate.trim() && (
                <Text style={styles.fieldError}>Please select or enter a visit date</Text>
              )}

              {/* Time Selector */}
              <View style={styles.timeSlotSectionWrap}>
                <Text style={styles.modalFieldLabel}>TIME SLOT *</Text>
                <View style={styles.quickChipsRow}>
                  {TIME_SLOTS.map(slot => {
                    const isSelected = !isCustomTime && scheduledTime === slot;
                    return (
                      <TouchableOpacity
                        key={slot}
                        style={[styles.quickDateChip, isSelected && styles.quickDateChipActive]}
                        onPress={() => {
                          setIsCustomTime(false);
                          setScheduledTime(slot);
                        }}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.quickDateChipText, isSelected && styles.quickDateChipTextActive]}>
                          {slot}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}

                  {/* + Custom manual time chip at the end */}
                  <TouchableOpacity
                    style={[
                      styles.quickDateChip,
                      isCustomTime && styles.quickDateChipActive,
                      { flexDirection: 'row', alignItems: 'center', gap: 4 },
                    ]}
                    onPress={() => {
                      setIsCustomTime(true);
                      if (TIME_SLOTS.includes(scheduledTime)) {
                        setScheduledTime('');
                      }
                    }}
                    activeOpacity={0.7}
                  >
                    <Icon name="plus" size={12} color={isCustomTime ? '#FFFFFF' : '#0D9488'} />
                    <Text style={[styles.quickDateChipText, isCustomTime && styles.quickDateChipTextActive, { fontWeight: '700' }]}>
                      Custom
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Custom manual time input only shown when + Custom is chosen */}
                {isCustomTime && (
                  <TextInput
                    style={[styles.modalInput, { marginTop: 4 }]}
                    placeholder="e.g. 01:15 PM"
                    placeholderTextColor="#94A3B8"
                    value={scheduledTime}
                    onChangeText={setScheduledTime}
                    autoFocus
                  />
                )}

                {hasAttemptedSchedule && !scheduledTime.trim() && (
                  <Text style={styles.fieldError}>Please select or enter a time slot</Text>
                )}
              </View>

              {/* Assigned Agent — Searchable AssignedUserPicker with comfortable spacing */}
              <View style={styles.assignedAgentSectionWrap}>
                <AssignedUserPicker
                  label="ASSIGNED AGENT"
                  placeholder="Select agent or Self"
                  selectedUid={assignedAgentUid}
                  selectedName={assignedAgentName}
                  required={true}
                  onSelect={({ uid, name }) => {
                    setAssignedAgentUid(uid);
                    setAssignedAgentName(name);
                  }}
                  onClear={() => {
                    setAssignedAgentUid(undefined);
                    setAssignedAgentName('');
                  }}
                />
                {hasAttemptedSchedule && !assignedAgentUid && (
                  <Text style={[styles.fieldError, { marginTop: 4 }]}>
                    Please select an assigned agent
                  </Text>
                )}
              </View>

              {/* Notes */}
              <Text style={styles.modalFieldLabel}>SPECIAL INSTRUCTIONS / NOTES</Text>
              <TextInput
                style={[styles.modalInput, { height: 75, textAlignVertical: 'top' }]}
                placeholder="e.g. Visitor requested keys from site office, arriving with family..."
                placeholderTextColor="#94A3B8"
                value={visitNotes}
                onChangeText={setVisitNotes}
                multiline
                numberOfLines={3}
              />
            </KeyboardAwareScrollView>

            {/* Modal Footer */}
            <View style={styles.modalFooterRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setIsScheduleModalVisible(false)}
                activeOpacity={0.7}
              >
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalSubmitBtn, isSubmittingSchedule && { opacity: 0.6 }]}
                onPress={handleConfirmScheduleVisit}
                disabled={isSubmittingSchedule}
                activeOpacity={0.8}
              >
                {isSubmittingSchedule ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalSubmitBtnText}>Book Site Visit</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ═══════════════════════════════════════════════════════════════════
          MODAL: SEARCH & SELECT PROPERTY (SEARCHABLE PICKER LIST)
      ═══════════════════════════════════════════════════════════════════ */}
      <Modal
        visible={isPropertyPickerVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsPropertyPickerVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.pickerModalOverlay}
        >
          <View style={styles.pickerModalContainer}>
            {/* Header */}
            <View style={styles.pickerModalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.pickerModalTitle}>Select Property</Text>
                <Text style={styles.pickerModalSubtitle}>
                  Showing {filteredPropertiesForPicker.length} of {propertiesList.length} properties
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsPropertyPickerVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Live Search Bar */}
            <View style={styles.pickerSearchContainer}>
              <Icon name="search" size={16} color="#0D9488" style={{ marginRight: 8 }} />
              <TextInput
                style={styles.pickerSearchInput}
                placeholder="Search by title, BHK, locality, city, price..."
                placeholderTextColor="#94A3B8"
                value={propertyPickerSearch}
                onChangeText={setPropertyPickerSearch}
                autoCorrect={false}
              />
              {propertyPickerSearch.length > 0 && (
                <TouchableOpacity
                  onPress={() => setPropertyPickerSearch('')}
                  style={styles.searchClearBtn}
                >
                  <Text style={styles.searchClearBtnText}>✕</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Properties List */}
            <FlatList
              data={filteredPropertiesForPicker}
              keyExtractor={item => item.uid}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.pickerListContent}
              renderItem={({ item }) => {
                const isSelected = selectedPropertyUid === item.uid;
                return (
                  <TouchableOpacity
                    style={[styles.propertyPickerRow, isSelected && styles.propertyPickerRowActive]}
                    onPress={() => {
                      setSelectedPropertyUid(item.uid);
                      setIsPropertyPickerVisible(false);
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.propertyPickerThumb, isSelected && styles.propertyPickerThumbActive]}>
                      <Icon name="building" size={16} color={isSelected ? '#0D9488' : '#64748B'} />
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={[styles.propertyPickerTitle, isSelected && styles.propertyPickerTitleActive]} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={styles.propertyPickerSub} numberOfLines={1}>
                        {[item.bhk, item.locality, item.city].filter(Boolean).join(' · ')}
                      </Text>
                      {item.price ? (
                        <View style={styles.propertyPickerPriceRow}>
                          <Text style={styles.propertyPickerPrice}>
                            {formatINR(item.price)}
                          </Text>
                          {item.listingType && (
                            <Text style={styles.propertyPickerListingType}>
                              {item.listingType.toUpperCase()}
                            </Text>
                          )}
                        </View>
                      ) : null}
                    </View>

                    <View style={[styles.radioCircle, isSelected && styles.radioCircleActive]}>
                      {isSelected && <View style={styles.radioDot} />}
                    </View>
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={
                <View style={styles.pickerEmptyWrap}>
                  <Icon name="search" size={28} color="#94A3B8" />
                  <Text style={styles.pickerEmptyTitle}>No properties found</Text>
                  <Text style={styles.pickerEmptySub}>
                    No property matches "{propertyPickerSearch}"
                  </Text>
                  {propertyPickerSearch.length > 0 && (
                    <TouchableOpacity
                      style={styles.pickerClearBtn}
                      onPress={() => setPropertyPickerSearch('')}
                    >
                      <Text style={styles.pickerClearBtnText}>Clear Search</Text>
                    </TouchableOpacity>
                  )}
                </View>
              }
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ═══════════════════════════════════════════════════════════════════
          MODAL: RESCHEDULE VISIT
      ═══════════════════════════════════════════════════════════════════ */}
      <Modal
        visible={isRescheduleModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsRescheduleModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Reschedule Site Visit</Text>
                <Text style={styles.modalSub}>{lead.name} · {rescheduleTarget?.propertyTitle}</Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsRescheduleModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <KeyboardAwareScrollView showsVerticalScrollIndicator={false} style={styles.modalFormScroll}>
              <Text style={styles.modalFieldLabel}>NEW DATE (YYYY-MM-DD)</Text>
              <View style={styles.quickChipsRow}>
                {[
                  { label: 'Tomorrow', val: getLocalDateString(1) },
                  { label: 'In 2 Days', val: getLocalDateString(2) },
                  { label: 'In 3 Days', val: getLocalDateString(3) },
                ].map(opt => (
                  <TouchableOpacity
                    key={opt.val}
                    style={[styles.quickDateChip, rescheduleDate === opt.val && styles.quickDateChipActive]}
                    onPress={() => setRescheduleDate(opt.val)}
                  >
                    <Text style={[styles.quickDateChipText, rescheduleDate === opt.val && styles.quickDateChipTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <DatePickerField
                value={rescheduleDate}
                onChange={setRescheduleDate}
                placeholder="Select new date"
                accentColor="#0D9488"
              />

              <Text style={styles.modalFieldLabel}>NEW TIME</Text>
              <View style={styles.quickChipsRow}>
                {['10:00 AM', '11:30 AM', '02:00 PM', '04:30 PM', '06:00 PM'].map(slot => (
                  <TouchableOpacity
                    key={slot}
                    style={[styles.quickDateChip, rescheduleTime === slot && styles.quickDateChipActive]}
                    onPress={() => setRescheduleTime(slot)}
                  >
                    <Text style={[styles.quickDateChipText, rescheduleTime === slot && styles.quickDateChipTextActive]}>
                      {slot}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                style={styles.modalInput}
                value={rescheduleTime}
                onChangeText={setRescheduleTime}
              />

              <Text style={styles.modalFieldLabel}>REASON / NOTES</Text>
              <TextInput
                style={[styles.modalInput, { height: 75, textAlignVertical: 'top' }]}
                placeholder="Reason for reschedule..."
                placeholderTextColor="#94A3B8"
                value={rescheduleNotes}
                onChangeText={setRescheduleNotes}
                multiline
              />
            </KeyboardAwareScrollView>

            <View style={styles.modalFooterRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setIsRescheduleModalVisible(false)}
              >
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalSubmitBtn, isSubmittingReschedule && { opacity: 0.6 }]}
                onPress={handleSubmitReschedule}
                disabled={isSubmittingReschedule}
              >
                {isSubmittingReschedule ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalSubmitBtnText}>Save Reschedule</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ═══════════════════════════════════════════════════════════════════
          MODAL: RECORD VISIT OUTCOME & FEEDBACK
      ═══════════════════════════════════════════════════════════════════ */}
      <Modal
        visible={isFeedbackModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsFeedbackModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Visit Outcome & Feedback</Text>
                <Text style={styles.modalSub}>{lead.name} · {activeVisitForFeedback?.propertyTitle}</Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsFeedbackModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <KeyboardAwareScrollView showsVerticalScrollIndicator={false} style={styles.modalFormScroll}>
              <Text style={styles.modalFieldLabel}>CLIENT INTEREST RATING</Text>
              <View style={styles.ratingStarsRow}>
                {[1, 2, 3, 4, 5].map(star => {
                  const isFilled = star <= feedbackRating;
                  return (
                    <TouchableOpacity
                      key={star}
                      style={[styles.starBtn, isFilled && styles.starBtnFilled]}
                      onPress={() => setFeedbackRating(star)}
                    >
                      <Text style={[styles.starBtnText, isFilled && styles.starBtnTextFilled]}>
                        ★ {star}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.modalFieldLabel}>CLIENT FEEDBACK / REACTION</Text>
              <TextInput
                style={[styles.modalInput, { height: 80, textAlignVertical: 'top' }]}
                placeholder="Client loved the floor plan, asked for discount on parking..."
                placeholderTextColor="#94A3B8"
                value={clientFeedbackText}
                onChangeText={setClientFeedbackText}
                multiline
              />

              <Text style={styles.modalFieldLabel}>RECOMMENDED NEXT ACTION</Text>
              <View style={styles.quickChipsRow}>
                {[
                  'Second Visit with Family',
                  'Send Negotiation Quote',
                  'Share Loan Options',
                  'Show Alternate Project',
                  'Follow-up in 3 Days',
                ].map(action => (
                  <TouchableOpacity
                    key={action}
                    style={[styles.quickDateChip, followUpActionText === action && styles.quickDateChipActive]}
                    onPress={() => setFollowUpActionText(action)}
                  >
                    <Text style={[styles.quickDateChipText, followUpActionText === action && styles.quickDateChipTextActive]}>
                      {action}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                style={styles.modalInput}
                placeholder="e.g. Schedule second visit with spouse"
                placeholderTextColor="#94A3B8"
                value={followUpActionText}
                onChangeText={setFollowUpActionText}
              />

              {/* Follow-up Due Date & Time */}
              {followUpActionText !== 'Not Interested' && (
                <>
                  <Text style={styles.modalFieldLabel}>FOLLOW-UP DUE DATE *</Text>
                  <View style={styles.quickChipsRow}>
                    {[
                      {
                        label: 'Tomorrow',
                        val: (() => {
                          const d = new Date(Date.now() + 86400000);
                          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                        })(),
                      },
                      {
                        label: 'In 2 Days',
                        val: (() => {
                          const d = new Date(Date.now() + 86400000 * 2);
                          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                        })(),
                      },
                      {
                        label: 'In 1 Week',
                        val: (() => {
                          const d = new Date(Date.now() + 86400000 * 7);
                          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                        })(),
                      },
                    ].map(preset => (
                      <TouchableOpacity
                        key={preset.label}
                        style={[styles.quickDateChip, feedbackFollowUpDate === preset.val && styles.quickDateChipActive]}
                        onPress={() => setFeedbackFollowUpDate(preset.val)}
                      >
                        <Text style={[styles.quickDateChipText, feedbackFollowUpDate === preset.val && styles.quickDateChipTextActive]}>
                          {preset.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <DatePickerField
                    value={feedbackFollowUpDate}
                    onChange={setFeedbackFollowUpDate}
                    placeholder="Select follow-up date"
                    accentColor="#0D9488"
                    allowClear
                  />

                  <Text style={styles.modalFieldLabel}>FOLLOW-UP TIME</Text>
                  <View style={styles.quickChipsRow}>
                    {['10:00 AM', '11:30 AM', '02:00 PM', '04:00 PM', '05:30 PM'].map(slot => (
                      <TouchableOpacity
                        key={slot}
                        style={[styles.quickDateChip, feedbackFollowUpTime === slot && styles.quickDateChipActive]}
                        onPress={() => setFeedbackFollowUpTime(slot)}
                      >
                        <Text style={[styles.quickDateChipText, feedbackFollowUpTime === slot && styles.quickDateChipTextActive]}>
                          {slot}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}
            </KeyboardAwareScrollView>

            <View style={styles.modalFooterRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setIsFeedbackModalVisible(false)}
              >
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalSubmitBtn, isSubmittingFeedback && { opacity: 0.6 }]}
                onPress={handleSubmitFeedback}
                disabled={isSubmittingFeedback}
              >
                {isSubmittingFeedback ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalSubmitBtnText}>Complete & Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ═══════════════════════════════════════════════════════════════════
          MODAL: LOG TOUCHPOINT
      ═══════════════════════════════════════════════════════════════════ */}
      <Modal
        visible={isLogModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsLogModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <TouchableOpacity
            style={{ flex: 1, justifyContent: 'flex-end' }}
            activeOpacity={1}
            onPress={() => setIsLogModalVisible(false)}
          >
            <View style={styles.modalCard} onStartShouldSetResponder={() => true}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Record Touchpoint</Text>
                <Text style={styles.modalSub}>{lead.name}</Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsLogModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.modalFieldLabel}>COMMUNICATION CHANNEL</Text>
            <View style={styles.channelRow}>
              {[
                { key: 'call', label: 'Call', icon: 'phone' as const },
                { key: 'whatsapp', label: 'WhatsApp', icon: 'whatsapp' as const },
                { key: 'email', label: 'Email', icon: 'mail' as const },
                { key: 'meeting', label: 'Meeting', icon: 'users' as const },
              ].map(c => {
                const isSelected = logChannel === c.key;
                return (
                  <TouchableOpacity
                    key={c.key}
                    style={[styles.channelChip, isSelected && styles.channelChipActive]}
                    onPress={() => setLogChannel(c.key as any)}
                  >
                    <Icon name={c.icon} size={15} color={isSelected ? '#FFFFFF' : '#475569'} />
                    <Text style={[styles.channelChipText, isSelected && styles.channelChipTextActive]}>
                      {c.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.modalFieldLabel}>DISCUSSION SUMMARY / NOTES</Text>
            <TextInput
              style={styles.noteInput}
              placeholder="e.g. Discussed 3BHK flat options, confirmed site visit for Saturday..."
              placeholderTextColor="#94A3B8"
              value={logNote}
              onChangeText={setLogNote}
              multiline
              numberOfLines={4}
            />

            <View style={styles.quickTagsRow}>
              {['Site Visit Scheduled', 'Brochure Sent', 'Negotiated', 'Follow-up Next Week'].map(tag => (
                <TouchableOpacity
                  key={tag}
                  style={styles.quickTag}
                  onPress={() => setLogNote(prev => (prev ? `${prev} · ${tag}` : tag))}
                >
                  <Text style={styles.quickTagText}>+ {tag}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.modalFooterRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setIsLogModalVisible(false)}
              >
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <Button
                title="Save Touchpoint"
                onPress={handleSaveTouchpoint}
                loading={isLoggingContact}
                style={{ flex: 1, marginLeft: 10 }}
              />
            </View>
          </View>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </Modal>

      {/* ── Create Deal Modal ── */}
      <Modal
        visible={isDealModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setIsDealModalVisible(false)}
      >
        <View style={styles.dealModalOverlay}>
          <View style={styles.dealModalSheet}>
            <View style={styles.dealModalHeader}>
              <Text style={styles.dealModalTitle}>Create Deal for {lead.name}</Text>
              <TouchableOpacity onPress={() => setIsDealModalVisible(false)}>
                <Text style={styles.dealModalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <KeyboardAwareScrollView contentContainerStyle={styles.dealModalBody}>
              <Text style={styles.dealFieldLabel}>Property *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dealPropScroll}>
                {propertiesList.map(p => {
                  const selected = dealPropertyUid === p.uid;
                  return (
                    <TouchableOpacity
                      key={p.uid}
                      style={[styles.dealPropChip, selected && styles.dealPropChipActive]}
                      onPress={() => {
                        setDealPropertyUid(p.uid);
                        if (p.price) setDealValueText(String(p.price));
                        if (p.ownerName) setDealSellerName(p.ownerName);
                      }}
                    >
                      <Text style={[styles.dealPropChipText, selected && styles.dealPropChipTextActive]} numberOfLines={1}>
                        {p.title}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <Text style={styles.dealFieldLabel}>Seller / Developer</Text>
              <TextInput
                style={styles.dealInput}
                value={dealSellerName}
                onChangeText={setDealSellerName}
                placeholder="Optional seller or developer"
                placeholderTextColor="#94A3B8"
              />

              <Text style={styles.dealFieldLabel}>Deal Type</Text>
              <View style={styles.dealToggleRow}>
                {(['sale', 'rent'] as DealType[]).map(t => (
                  <TouchableOpacity
                    key={t}
                    style={[styles.dealTogglePill, dealType === t && styles.dealTogglePillActive]}
                    onPress={() => setDealType(t)}
                  >
                    <Text style={[styles.dealToggleText, dealType === t && styles.dealToggleTextActive]}>
                      {t === 'sale' ? 'Sale / Purchase' : 'Rental / Lease'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.dealFieldLabel}>Deal Value (₹) *</Text>
              <TextInput
                style={styles.dealInput}
                value={dealValueText}
                onChangeText={setDealValueText}
                keyboardType="numeric"
                placeholder={selectedDealProperty?.price ? String(selectedDealProperty.price) : 'e.g. 25000000'}
                placeholderTextColor="#94A3B8"
              />

              <Text style={styles.dealFieldLabel}>Commission Rule</Text>
              <View style={styles.dealToggleRow}>
                {(['percentage', 'fixed'] as CommissionType[]).map(ct => (
                  <TouchableOpacity
                    key={ct}
                    style={[styles.dealTogglePill, dealCommissionType === ct && styles.dealTogglePillActive]}
                    onPress={() => setDealCommissionType(ct)}
                  >
                    <Text style={[styles.dealToggleText, dealCommissionType === ct && styles.dealToggleTextActive]}>
                      {ct === 'percentage' ? 'Percentage (%)' : 'Fixed Fee (₹)'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {dealCommissionType === 'percentage' ? (
                <View>
                  <Text style={styles.dealFieldLabel}>Brokerage Rate (%)</Text>
                  <TextInput
                    style={styles.dealInput}
                    value={dealCommissionRateText}
                    onChangeText={setDealCommissionRateText}
                    keyboardType="numeric"
                    placeholder="2.0"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              ) : (
                <View>
                  <Text style={styles.dealFieldLabel}>Fixed Brokerage (₹)</Text>
                  <TextInput
                    style={styles.dealInput}
                    value={dealFixedCommissionText}
                    onChangeText={setDealFixedCommissionText}
                    keyboardType="numeric"
                    placeholder="e.g. 150000"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              )}

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.dealFieldLabel}>GST (%)</Text>
                  <TextInput
                    style={styles.dealInput}
                    value={dealGstText}
                    onChangeText={setDealGstText}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.dealFieldLabel}>Agent Split (%)</Text>
                  <TextInput
                    style={styles.dealInput}
                    value={dealAgentSplitText}
                    onChangeText={setDealAgentSplitText}
                    keyboardType="numeric"
                    placeholder="50"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              </View>

              <View style={styles.dealPreviewCard}>
                <Text style={styles.dealPreviewTitle}>COMMISSION BREAKDOWN</Text>
                <View style={styles.dealPreviewRow}>
                  <Text style={styles.dealPreviewLabel}>Gross Brokerage</Text>
                  <Text style={styles.dealPreviewVal}>{formatINR(dealLivePreview.gross)}</Text>
                </View>
                <View style={styles.dealPreviewRow}>
                  <Text style={styles.dealPreviewLabel}>Net Receivable</Text>
                  <Text style={[styles.dealPreviewVal, { color: '#0D9488' }]}>{formatINR(dealLivePreview.net)}</Text>
                </View>
                <View style={styles.dealPreviewRow}>
                  <Text style={styles.dealPreviewLabel}>Agent ({dealAgentSplitText || 0}%) / Agency</Text>
                  <Text style={styles.dealPreviewVal}>
                    {formatINR(dealLivePreview.agent)} / {formatINR(dealLivePreview.agency)}
                  </Text>
                </View>
              </View>

              <AssignedUserPicker
                label="Closing Agent"
                selectedUid={dealAgentUid}
                selectedName={dealAgentName}
                onSelect={u => {
                  setDealAgentUid(u.uid);
                  setDealAgentName(u.name);
                }}
                onClear={() => {
                  setDealAgentUid(undefined);
                  setDealAgentName('');
                }}
              />

              <Text style={styles.dealFieldLabel}>Notes</Text>
              <TextInput
                style={[styles.dealInput, { height: 68, textAlignVertical: 'top' }]}
                value={dealNotes}
                onChangeText={setDealNotes}
                multiline
                placeholder="Deal terms or milestone notes..."
                placeholderTextColor="#94A3B8"
              />

              <Button
                title={isSubmittingDeal ? 'Creating Deal...' : 'Create Deal'}
                onPress={handleSubmitDeal}
                disabled={isSubmittingDeal}
              />
            </KeyboardAwareScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

// ─── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },

  /* Top Header */
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    position: 'relative',
    zIndex: 50,
  },
  headerBackBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  headerScreenTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  /* Dropdown Menu */
  menuBackdrop: {
    position: 'absolute',
    top: -100,
    bottom: -1000,
    left: -100,
    right: -100,
    zIndex: 99,
  },
  dropdownMenu: {
    position: 'absolute',
    top: 52,
    right: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 6,
    width: 160,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 8,
    zIndex: 100,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  menuItemText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
  },
  menuDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 2,
  },

  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },

  /* Profile Hero Card */
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  profileHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: '#007A78',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#007A78',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  profileInfoCol: {
    flex: 1,
    gap: 6,
  },
  heroNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroLeadName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    flex: 1,
    letterSpacing: -0.3,
  },
  heroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  heroLeadCode: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.4,
  },
  headerStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  headerStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  headerStatusText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  headerSubDivider: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#CBD5E1',
  },
  priorityPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  priorityPillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  profileContactList: {
    gap: 4,
    marginTop: 2,
  },
  profileContactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  leadPhoneText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  leadEmailText: {
    fontSize: 12,
    color: '#64748B',
  },

  /* Quick Action Icons */
  iconActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  actionIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },

  /* Tab Bar Navigation */
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 4,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  tabItemActive: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
  },
  tabItemText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  tabItemTextActive: {
    color: '#0D9488',
    fontWeight: '700',
  },
  tabCountBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
  },
  tabCountBadgeActive: {
    backgroundColor: '#0D9488',
  },
  tabCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  tabCountTextActive: {
    color: '#FFFFFF',
  },

  /* Common Card */
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cardHeaderBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  cardHeaderTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#64748B',
  },

  /* Stepper */
  stepperScroll: {
    paddingVertical: 4,
    paddingRight: 8,
  },
  stepperItemWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepperPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 22,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  stepperPillActive: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  stepperPillPast: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  stepperDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperDotActive: {
    backgroundColor: '#FFFFFF',
  },
  stepperDotPast: {
    backgroundColor: '#10B981',
  },
  stepperDotText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94A3B8',
  },
  stepperDotTextActive: {
    color: '#0D9488',
  },
  stepperText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
  },
  stepperTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  stepperTextPast: {
    color: '#15803D',
    fontWeight: '700',
  },
  stepperConnector: {
    width: 16,
    height: 2,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 2,
    borderRadius: 1,
  },
  stepperConnectorDone: {
    backgroundColor: '#86EFAC',
  },

  /* 3-Metric Summary */
  metricsBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 8,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  metricItem: {
    flex: 1,
    alignItems: 'center',
  },
  metricValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  metricDivider: {
    width: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 4,
  },

  /* Requirements */
  budgetCard: {
    backgroundColor: '#F0FDFA',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#CCFBF1',
  },
  budgetSubtitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0F766E',
    letterSpacing: 0.5,
  },
  budgetAmount: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F766E',
    marginTop: 2,
  },
  attributesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  attrBox: {
    width: '48%',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  attrKey: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
  attrVal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 2,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  locationText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0D9488',
  },

  /* Notes */
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  noteLabel: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  noteValue: {
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '600',
  },
  remarksBubble: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 12,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  remarksText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 18,
  },

  /* Site Visits Tab Elements */
  visitsTabHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  visitsTabTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  visitsTabSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  scheduleVisitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0D9488',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    elevation: 2,
    shadowColor: '#0D9488',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
  },
  scheduleVisitBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  loadingBox: {
    padding: 30,
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748B',
  },
  emptyVisitsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyVisitsTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
  },
  emptyVisitsSub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 18,
    paddingHorizontal: 10,
  },
  emptyScheduleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0D9488',
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: 24,
    elevation: 3,
    shadowColor: '#0D9488',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  emptyScheduleBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  /* Visit Cards */
  visitsList: {
    gap: 12,
  },
  visitCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  visitCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  visitDateTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  visitDateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F0FDFA',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  visitDateBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0D9488',
  },
  visitTimeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  visitTimeBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  propertyStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 8,
    marginBottom: 10,
  },
  propertyStripTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
  },
  propertyStripLocation: {
    fontSize: 11,
    color: '#64748B',
    maxWidth: 120,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  agentText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '500',
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  ratingStar: {
    fontSize: 12,
    color: '#D97706',
  },
  ratingVal: {
    fontSize: 11,
    fontWeight: '800',
    color: '#B45309',
  },
  priceTag: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F766E',
  },
  feedbackBox: {
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    padding: 8,
    marginBottom: 10,
  },
  feedbackText: {
    fontSize: 12,
    fontStyle: 'italic',
    color: '#334155',
  },
  followUpTag: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0D9488',
    marginTop: 4,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  actionConfirm: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  actionConfirmText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  actionPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F0FDFA',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  actionPrimaryText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0D9488',
  },
  actionEdit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  actionEditText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
  },
  actionDelete: {
    marginLeft: 'auto',
    padding: 6,
  },

  /* Timeline Tab */
  logIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F0FDFA',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CCFBF1',
  },
  logIconBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0D9488',
  },
  timelineList: {
    marginTop: 4,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  timelineTrack: {
    width: 20,
    alignItems: 'center',
  },
  timelineNode: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#0D9488',
    marginTop: 5,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 4,
  },
  timelineContent: {
    flex: 1,
    paddingLeft: 10,
    paddingBottom: 16,
  },
  timelineTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  timelineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  timelineBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  timelineDateText: {
    fontSize: 11,
    color: '#94A3B8',
  },
  timelineNoteCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 8,
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  timelineNoteText: {
    fontSize: 12,
    color: '#334155',
    lineHeight: 16,
  },
  timelineAgent: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 3,
  },
  emptyTimeline: {
    padding: 24,
    alignItems: 'center',
  },
  emptyCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  emptySub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
  },

  /* Modals */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseBtnText: {
    fontSize: 15,
    color: '#475569',
    fontWeight: '700',
  },
  modalFormScroll: {
    maxHeight: 460,
  },
  modalFieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: '#64748B',
    marginTop: 12,
    marginBottom: 6,
  },
  modalInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  leadLockCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F0FDFA',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#CCFBF1',
  },
  leadLockAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
  },
  leadLockAvatarText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  leadLockName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  leadLockPhone: {
    fontSize: 12,
    color: '#475569',
  },
  leadLockPref: {
    fontSize: 11,
    color: '#0D9488',
    marginTop: 1,
  },
  lockedBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  lockedBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#15803D',
  },
  chipsRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  pickerChip: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginRight: 8,
    maxWidth: 220,
  },
  pickerChipActive: {
    backgroundColor: '#F0FDFA',
    borderColor: '#0D9488',
  },
  pickerChipTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  pickerChipTitleActive: {
    color: '#0D9488',
  },
  pickerChipSub: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 2,
  },
  pickerChipSubActive: {
    color: '#0F766E',
  },
  timeSlotSectionWrap: {
    marginBottom: 4,
  },
  assignedAgentSectionWrap: {
    marginTop: 18,
    marginBottom: 10,
  },
  quickChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  quickDateChip: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  quickDateChipActive: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  quickDateChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  quickDateChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  noDataHint: {
    fontSize: 12,
    color: '#94A3B8',
    fontStyle: 'italic',
    paddingVertical: 6,
  },
  fieldError: {
    fontSize: 11,
    color: '#DC2626',
    marginTop: 4,
  },
  ratingStarsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  starBtn: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  starBtnFilled: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  starBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  starBtnTextFilled: {
    color: '#B45309',
  },
  channelRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  channelChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingVertical: 8,
  },
  channelChipActive: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  channelChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  channelChipTextActive: {
    color: '#FFFFFF',
  },
  noteInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    color: '#0F172A',
    height: 90,
    textAlignVertical: 'top',
  },
  quickTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
    marginBottom: 14,
  },
  quickTag: {
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  quickTagText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  modalFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  modalCancelBtn: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  modalSubmitBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSubmitBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  /* Form Section Headers & Selected Trigger Cards (Follow-up Design) */
  formSectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    marginBottom: 6,
  },
  formSectionChangeLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0D9488',
  },
  pickerTriggerEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    gap: 12,
  },
  pickerTriggerError: {
    borderColor: '#EF4444',
    backgroundColor: '#FEF2F2',
  },
  pickerTriggerIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerTriggerEmptyTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  pickerTriggerEmptySub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  selectArrowWrap: {
    padding: 4,
  },
  selectedPropertyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    gap: 12,
  },
  selectedPropertyIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedPropertyName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  selectedPropertySub: {
    fontSize: 11,
    color: '#64748B',
  },
  selectedPropertyPrice: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0D9488',
    marginTop: 2,
  },
  selectedPropertyActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  propertyActionIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Searchable Picker Bottom Sheet Modals (Follow-up Design) */
  pickerModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'flex-end',
  },
  pickerModalContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    maxHeight: '88%',
    minHeight: '65%',
  },
  pickerModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  pickerModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  pickerModalSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  pickerSearchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 12,
  },
  pickerSearchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    paddingVertical: 8,
  },
  searchClearBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchClearBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  pickerListContent: {
    paddingBottom: 24,
  },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleActive: {
    borderColor: '#0D9488',
    backgroundColor: '#F0FDFA',
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#0D9488',
  },
  propertyPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    marginBottom: 8,
    gap: 12,
  },
  propertyPickerRowActive: {
    backgroundColor: '#F0FDFA',
    borderColor: '#0D9488',
  },
  propertyPickerThumb: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  propertyPickerThumbActive: {
    backgroundColor: '#F0FDFA',
    borderColor: '#99F6E4',
  },
  propertyPickerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  propertyPickerTitleActive: {
    color: '#0D9488',
  },
  propertyPickerSub: {
    fontSize: 11,
    color: '#64748B',
  },
  propertyPickerPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  propertyPickerPrice: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0D9488',
  },
  propertyPickerListingType: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748B',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 3,
  },
  pickerEmptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  pickerEmptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#334155',
    marginTop: 10,
  },
  pickerEmptySub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
    textAlign: 'center',
  },
  pickerClearBtn: {
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: '#0D9488',
    borderRadius: 8,
  },
  pickerClearBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // ── Customer Interest Card Styles ──
  interestRatingHeaderPill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  interestRatingHeaderPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#B45309',
  },
  interestCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginBottom: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  interestCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  interestCardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  interestIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  interestCardTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1E293B',
    letterSpacing: 0.5,
  },
  interestCardSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  interestBadgePill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  interestBadgePillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  interestBadgeHot: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
  },
  interestBadgeHotText: {
    color: '#B91C1C',
    fontSize: 10,
    fontWeight: '800',
  },
  interestBadgeWarm: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FCD34D',
  },
  interestBadgeWarmText: {
    color: '#B45309',
    fontSize: 10,
    fontWeight: '800',
  },
  interestBadgeCold: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
  },
  interestBadgeColdText: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '800',
  },
  interestBadgePending: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
  },
  interestBadgePendingText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#94A3B8',
  },
  interestCardBody: {
    gap: 12,
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 6,
  },
  scoreBigWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  scoreBigNumber: {
    fontSize: 32,
    fontWeight: '900',
    color: '#B45309',
  },
  scoreMax: {
    fontSize: 14,
    fontWeight: '700',
    color: '#94A3B8',
    marginLeft: 3,
  },
  starsAndBarWrap: {
    flex: 1,
    gap: 6,
  },
  starsRowInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  bigStar: {
    fontSize: 20,
  },
  bigStarOn: {
    color: '#F59E0B',
  },
  bigStarOff: {
    color: '#E2E8F0',
  },
  interestProgressBarBg: {
    height: 7,
    backgroundColor: '#F1F5F9',
    borderRadius: 4,
    overflow: 'hidden',
  },
  interestProgressBarFill: {
    height: '100%',
    backgroundColor: '#F59E0B',
    borderRadius: 4,
  },
  interestPropertyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#F0FDFA',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CCFBF1',
  },
  interestPropertyText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F766E',
    flex: 1,
  },
  interestPropertyDate: {
    fontSize: 11,
    color: '#14B8A6',
    fontWeight: '600',
  },
  interestFeedbackQuoteBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#0D9488',
    position: 'relative',
  },
  interestFeedbackQuoteMark: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0D9488',
    lineHeight: 22,
    marginBottom: -6,
  },
  interestFeedbackQuoteText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 19,
    fontStyle: 'italic',
  },
  interestFollowUpBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    gap: 6,
  },
  interestFollowUpLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  interestFollowUpValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E40AF',
    flex: 1,
  },
  interestFollowUpDateChip: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
    backgroundColor: '#2563EB',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  interestEmptyBody: {
    paddingVertical: 12,
    alignItems: 'center',
    gap: 6,
  },
  interestEmptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  interestEmptySub: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 8,
  },
  interestEmptyScheduleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
  },
  interestEmptyScheduleBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0D9488',
  },
  createDealBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
  },
  createDealBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    paddingRight: 8,
  },
  createDealIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
  },
  createDealBannerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#065F46',
  },
  createDealBannerSub: {
    fontSize: 11,
    color: '#047857',
    marginTop: 1,
  },
  createDealActionPill: {
    backgroundColor: '#0D9488',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  createDealActionText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  dealModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  dealModalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
  },
  dealModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  dealModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  dealModalClose: {
    fontSize: 18,
    color: '#64748B',
    fontWeight: '700',
    padding: 4,
  },
  dealModalBody: {
    padding: 16,
    paddingBottom: 32,
    gap: 10,
  },
  dealFieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginTop: 4,
  },
  dealInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  dealPropScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  dealPropChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    maxWidth: 180,
  },
  dealPropChipActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  dealPropChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  dealPropChipTextActive: {
    color: '#FFFFFF',
  },
  dealToggleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  dealTogglePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  dealTogglePillActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  dealToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  dealToggleTextActive: {
    color: '#FFFFFF',
  },
  dealPreviewCard: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: 12,
    padding: 12,
    marginTop: 4,
    gap: 4,
  },
  dealPreviewTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0D9488',
    letterSpacing: 0.7,
    marginBottom: 4,
  },
  dealPreviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dealPreviewLabel: {
    fontSize: 12,
    color: '#475569',
  },
  dealPreviewVal: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
});
