export type MedicalSpecialty =
  | 'التمريض والعناية السريرية'
  | 'الإسعافات الأولية والطوارئ'
  | 'الصيدلة والمختبرات الطبية'
  | 'التشريح ووظائف الأعضاء';

export type RequestStatus = 'pending' | 'approved' | 'rejected';

export type CourseImageKey = 'nursing' | 'pharmacy' | 'emergency' | 'anatomy';

export const OWNER_ADMIN_EMAILS = [
  'noamanalbanna24@gmail.com',
  'nomanalbanna2452005@gmail.com',
  'hyma22814@gmail.com',
] as const;

export const MEDICAL_SPECIALTIES: MedicalSpecialty[] = [
  'التمريض والعناية السريرية',
  'الإسعافات الأولية والطوارئ',
  'الصيدلة والمختبرات الطبية',
  'التشريح ووظائف الأعضاء',
];

export const STATUS_LABELS: Record<RequestStatus, string> = {
  pending: 'قيد المراجعة',
  approved: 'مقبول',
  rejected: 'غير مقبول',
};

export type PublisherRole = 'admin' | 'moderator' | '';

export interface UserProfile {
  uid: string;
  name: string;
  email?: string;
  specialty: MedicalSpecialty;
  phone: string;
  bio: string;
  photo: string;
  visits?: number;
  hoursCompleted?: number;
  lecturesAttended?: number;
  lastVisitLabel?: string;
  joinedLabel?: string;
}

export const ONLINE_COURSE_IDS = [
  'online-nursing',
  'online-pharmacy',
  'online-emergency',
  'online-anatomy',
] as const;

export type OnlineCourseId = (typeof ONLINE_COURSE_IDS)[number];

export type ActivationSource = 'payment_request' | 'direct_grant';

export interface JoinRequest {
  id: string;
  uid: string;
  name: string;
  email: string;
  specialty: MedicalSpecialty;
  note: string;
  paymentMethod?: PaymentMethodId;
  receiptRef?: string;
  receiptImage?: string;
  requestedCourseIds?: string[];
  approvedCourseIds?: string[];
  status: RequestStatus;
  createdAtLabel: string;
  reviewedByUid?: string;
  reviewedByName?: string;
  reviewedByEmail?: string;
  reviewedAtLabel?: string;
  activationSource?: ActivationSource;
  adminNote?: string;
}

export interface InPersonCourse {
  id: string;
  title: string;
  category: MedicalSpecialty;
  level: string;
  date: string;
  place: string;
  seats: number;
  description: string;
  imageKey: CourseImageKey;
  imageUrl: string;
  createdByName?: string;
  createdByRole?: PublisherRole;
  isDefaultPreview?: boolean;
}

export interface InPersonRegistration {
  id: string;
  courseId: string;
  uid: string;
  name: string;
  phone: string;
  note: string;
  status: RequestStatus;
}

export interface LessonCheckpoint {
  id: string;
  timeSec: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface CourseLesson {
  id: string;
  title: string;
  durationSec: number;
  videoUrl: string;
  posterUrl?: string;
  checkpoints: LessonCheckpoint[];
}

export interface OnlineCourse {
  id: string;
  title: string;
  category: MedicalSpecialty;
  level: string;
  units: string;
  description: string;
  imageKey: CourseImageKey;
  imageUrl?: string;
  lessonsPublished: boolean;
  lessons: CourseLesson[];
  isCustom?: boolean;
  createdByName?: string;
  createdByRole?: PublisherRole;
}

export interface MedicalFact {
  id: string;
  category: 'general' | 'anatomy' | 'nursing' | 'emergency' | 'pharmacy';
  categoryLabel: string;
  stat: string;
  question: string;
  answer: string;
  description: string;
  imageKey:
    | 'vitals'
    | 'hydration'
    | 'sleep'
    | 'anatomy'
    | 'heart'
    | 'brain'
    | 'classroom'
    | 'nursing'
    | 'study'
    | 'cpr'
    | 'emergency'
    | 'pharmacy';
}

export type PaymentMethodId = 'jawwalpay' | 'palpay' | 'bop';

export const PAYMENT_METHOD_LABELS: Record<PaymentMethodId, string> = {
  jawwalpay: 'جوال بي (Jawwal Pay)',
  palpay: 'محفظة بال باي (PalPay)',
  bop: 'بنك فلسطين',
};

export interface PaymentSettings {
  jawwalPayNumber: string;
  palPayNumber: string;
  bopAccountName: string;
  bopAccountNumber: string;
  bopIban: string;
}

export const EMPTY_PAYMENT_SETTINGS: PaymentSettings = {
  jawwalPayNumber: '',
  palPayNumber: '',
  bopAccountName: '',
  bopAccountNumber: '',
  bopIban: '',
};

export interface AuditLogEntry {
  id: string;
  action: string;
  actorUid: string;
  actorName: string;
  actorEmail: string;
  actorRole: 'admin' | 'moderator';
  details: string;
  createdAtLabel: string;
}

export interface BannedUser {
  email: string;
  name: string;
  photo: string;
  reason: string;
  bannedBy: string;
  createdAtLabel: string;
}

export type SupportChatStatus = 'waiting' | 'assigned' | 'closed';
export type ChatSenderRole = 'student' | 'admin' | 'system';

export interface SupportChat {
  id: string;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  studentPhoto: string;
  status: SupportChatStatus;
  assignedAdminUid: string;
  assignedAdminName: string;
  assignedAdminEmail: string;
  lastMessageText: string;
  lastMessageSenderRole: ChatSenderRole;
  lastMessageAtMs: number;
  lastMessageAtLabel: string;
  unreadByAdmin: boolean;
  unreadByStudent: boolean;
}

export interface SupportChatMessage {
  id: string;
  senderUid: string;
  senderName: string;
  senderRole: ChatSenderRole;
  text: string;
  createdAtLabel: string;
}

export type CertificateCourseType = 'online' | 'inperson';
export type StudentGender = 'male' | 'female';

export interface CertificateRecord {
  certCode: string;
  studentUid: string;
  studentName: string;
  studentGender?: StudentGender;
  courseId: string;
  courseTitle: string;
  courseType: CertificateCourseType;
  specialty: MedicalSpecialty;
  issueDate: string;
  grade: string;
  instructorName: string;
  issuedByUid: string;
  issuedByName: string;
  revoked: boolean;
}

export type AttendanceStatus = 'present' | 'absent' | 'excused';

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: 'حاضر',
  absent: 'غائب',
  excused: 'بعذر',
};

export interface AttendanceRecord {
  id: string;
  courseType: CertificateCourseType;
  courseId: string;
  courseTitle: string;
  specialty: MedicalSpecialty;
  sessionDate: string;
  sessionTitle: string;
  instructorName: string;
  studentUid: string;
  studentName: string;
  status: AttendanceStatus;
  note: string;
  recordedByUid: string;
  recordedByName: string;
  createdAtLabel?: string;
}

export interface StudentReview {
  id: string;
  uid: string;
  name: string;
  specialty: MedicalSpecialty;
  courseType: CertificateCourseType;
  rating: number;
  comment: string;
  status: RequestStatus;
  createdAtLabel: string;
}

export interface SyllabusUnit {
  title: string;
  duration: string;
  topics: string[];
}

export interface CourseSyllabusInfo {
  instructorName: string;
  instructorRole: string;
  estimatedHours: string;
  outcomes: string[];
  units: SyllabusUnit[];
}

export interface StudyReferenceSheet {
  specialty: MedicalSpecialty;
  title: string;
  subtitle: string;
  sections: {
    heading: string;
    rows: { label: string; value: string; note?: string }[];
  }[];
}

export interface FlashcardItem {
  id: string;
  specialty: MedicalSpecialty;
  front: string;
  back: string;
  tag: string;
}

export interface QuizQuestion {
  id: string;
  specialty: MedicalSpecialty;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ContactMessage {
  id: string;
  uid: string;
  name: string;
  email: string;
  message: string;
  isRead: boolean;
  createdAtLabel: string;
}

export type AnnouncementTone = 'info' | 'ok' | 'warn';
export type AnnouncementLinkTarget = '' | 'courses' | 'inperson' | 'payment' | 'verify';

export interface AnnouncementSettings {
  enabled: boolean;
  text: string;
  tone: AnnouncementTone;
  linkLabel: string;
  linkTarget: AnnouncementLinkTarget;
}

export const EMPTY_ANNOUNCEMENT_SETTINGS: AnnouncementSettings = {
  enabled: false,
  text: '',
  tone: 'info',
  linkLabel: '',
  linkTarget: '',
};

export type CourseResourceType = 'pdf' | 'slides' | 'sheet' | 'link';

export interface CourseResource {
  id: string;
  courseId: string;
  courseTitle: string;
  title: string;
  description: string;
  fileUrl: string;
  fileType: CourseResourceType;
  createdByUid: string;
  createdByName: string;
  createdAtLabel?: string;
}

export interface CourseQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface CourseQuiz {
  courseId: string;
  courseTitle: string;
  passScore: number;
  enabled: boolean;
  questions: CourseQuizQuestion[];
  updatedByUid: string;
  updatedAtLabel?: string;
}

export interface QuizAttempt {
  id: string;
  courseId: string;
  courseTitle: string;
  studentUid: string;
  studentName: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
  passed: boolean;
  updatedAtLabel?: string;
}
