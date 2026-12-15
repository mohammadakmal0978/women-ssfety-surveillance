export type AlertStatus = 'Active' | 'Acknowledged' | 'Dispatched' | 'Resolved' | 'Cancelled';
export type AlertMode = 'loud' | 'silent';

export type IncidentCategory =
  | 'Harassment'
  | 'Stalking'
  | 'Suspicious Activity'
  | 'Poor Lighting'
  | 'Medical Distress'
  | 'Unauthorized Entry';

export type IncidentSeverity = 'Low' | 'Medium' | 'High' | 'Critical';
export type IncidentStatus = 'Pending' | 'Investigating' | 'Patrol Dispatched' | 'Resolved';

export type EscortStatus = 'Requested' | 'Assigned' | 'Completed';
export type ContactStatus = 'New' | 'Reviewed' | 'Responded';

export interface SurveillanceCamera {
  id: string;
  code: string;
  name: string;
  sector: string;
  lat: number;
  lng: number;
  mapX: number;
  mapY: number;
  status: 'Streaming' | 'Alerting' | 'Maintenance';
  lightingLux: number;
  crowdLevel: 'Low' | 'Moderate' | 'High';
  aiTracking: boolean;
  nightVision: boolean;
  sirenActive: boolean;
  lastMotionAt: string;
}

export interface PatrolUnit {
  id: string;
  callSign: string;
  officerName: string;
  sector: string;
  lat: number;
  lng: number;
  mapX: number;
  mapY: number;
  status: 'Available' | 'Patrolling' | 'Dispatched';
  assignedAlertId: string | null;
  etaMinutes: number;
}

export interface SafeZone {
  id: string;
  name: string;
  type: 'Blue Light Tower' | 'Security Booth' | '24/7 Safe Haven' | 'Medical Desk';
  sector: string;
  mapX: number;
  mapY: number;
  lightingScore: number;
}

export interface SosAlert {
  id: string;
  code: string;
  mode: AlertMode;
  status: AlertStatus;
  reporterName: string;
  phone: string;
  sector: string;
  lat: number;
  lng: number;
  mapX: number;
  mapY: number;
  note: string;
  assignedUnitId: string | null;
  notifiedGuardians: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PublicSosSummary {
  id: string;
  code: string;
  mode: AlertMode;
  status: AlertStatus;
  sector: string;
  lat: number;
  lng: number;
  mapX: number;
  mapY: number;
  assignedUnitId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IncidentReport {
  id: string;
  caseId: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  status: IncidentStatus;
  sector: string;
  description: string;
  occurredAt: string;
  anonymous: boolean;
  reporterName: string;
  reporterContact: string;
  adminNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicIncidentReport {
  id: string;
  caseId: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  status: IncidentStatus;
  sector: string;
  description: string;
  occurredAt: string;
  anonymous: boolean;
  reporterLabel: string;
  adminNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface TrustedContact {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  email: string;
  notifyBySms: boolean;
}

export interface EscortRequest {
  id: string;
  ticketId: string;
  requesterName: string;
  phone: string;
  fromSector: string;
  toSector: string;
  scheduledTime: string;
  status: EscortStatus;
  assignedUnit: string | null;
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: ContactStatus;
  createdAt: string;
}

export interface DashboardOverview {
  cameras: SurveillanceCamera[];
  patrolUnits: PatrolUnit[];
  safeZones: SafeZone[];
  activeAlerts: PublicSosSummary[];
  stats: {
    activeCameras: number;
    availableUnits: number;
    avgResponseMinutes: number;
    resolvedIncidentsCount: number;
  };
}

export interface AdminStatusResponse {
  configured: boolean;
  envManaged: boolean;
  authenticated: boolean;
}

export interface AdminOverviewResponse {
  alerts: SosAlert[];
  incidents: IncidentReport[];
  cameras: SurveillanceCamera[];
  patrolUnits: PatrolUnit[];
  escorts: EscortRequest[];
  contacts: ContactMessage[];
}
