import { useEffect, useState } from "react";
import TeacherTraining from "./Training/TeacherTraining";
import CentreTraining from "./Training/CentreTraining";
import { getJson } from "./Training/trainingApi";
import "./AdminInterviewBooking.css";
import { centerNow } from "../utils/centerTime";
import { API_BASE_URL } from "../config/api";
import { openChatbotAsTeacher, openExamSite } from "../openSignedIn";
import TeacherAllocation from "./ParentTeacherInterviews/TeacherAllocation";
import InterviewReminders from "./ParentTeacherInterviews/InterviewReminders";
import EventHistory from "./ParentTeacherInterviews/EventHistory";
import HomeworkConfiguration from "../pages/HomeworkConfiguration";
import HomeworkAutomation from "../pages/HomeworkAutomation";
import HomeworkWeeklyDashboard from "../pages/HomeworkWeeklyDashboard";
import TestEmail from "../pages/TestEmail";
import AdminGamifiedQuiz from "./AdminGamifiedQuiz";
import ManageTerm from "./chatbot/ManageTerm";
import ChatbotLoginSettings from "./chatbot/ChatbotLoginSettings";
import ChatbotConversationsAdmin from "./chatbot/ChatbotConversationsAdmin";
import BookletAccessRequests from "./chatbot/BookletAccessRequests";
import { loadBookletRequests } from "./chatbot/bookletRequestsApi";
import UsageDashboard from "./chatbot/UsageDashboard";
import ManageClasses from "./exams/ManageClasses";
import ManageClassYears from "./exams/ManageClassYears";
import ExamUserManagement from "./exams/userManagement/ExamUserManagement";
import QuizSetup from "./exams/QuizSetup";
import QuizSetup_MathematicalReasoning from "./exams/QuizSetup_MathematicalReasoning";
import QuizSetup_reading from "./exams/QuizSetup_reading";
import QuizSetup_writing from "./exams/QuizSetup_writing";
import QuizSetupOCThinkingSkills from "./exams/QuizSetupOCThinkingSkills";
import QuizSetup_OC_MathematicalReasoning from "./exams/QuizSetup_OC_MathematicalReasoning";
import QuizSetup_oc_reading from "./exams/QuizSetup_oc_reading";
import QuizSetup_oc_writing from "./exams/QuizSetup_oc_writing";
import QuizSetup_naplan from "./exams/QuizSetup_naplan";
import QuizSetup_naplan_language_conventions from "./exams/QuizSetup_naplan_language_conventions";
import QuizSetup_naplan_reading from "./exams/QuizSetup_naplan_reading";
import QuizSetup_naplan_writing from "./exams/QuizSetup_naplan_writing";
import StudentWinForm from "./StudentWins/StudentWinForm";
import SocialMediaTab from "./SocialMedia/SocialMediaTab";
const parseTime = (time) => {
  if (!time || typeof time !== "string") return null;

  const value = time.trim();

  // Native <input type="time"> format: HH:MM
  const twentyFourHourMatch = value.match(/^(\d{2}):(\d{2})$/);

  if (twentyFourHourMatch) {
    const hours = Number(twentyFourHourMatch[1]);
    const minutes = Number(twentyFourHourMatch[2]);

    if (hours > 23 || minutes > 59) return null;

    return hours * 60 + minutes;
  }

  // Existing 12-hour format: h:mm AM/PM
  const twelveHourMatch = value.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);

  if (!twelveHourMatch) return null;

  let hours = Number(twelveHourMatch[1]);
  const minutes = Number(twelveHourMatch[2]);
  const period = twelveHourMatch[3].toUpperCase();

  if (hours < 1 || hours > 12 || minutes > 59) return null;

  if (hours === 12) hours = 0;
  if (period === "PM") hours += 12;

  return hours * 60 + minutes;
};

const toApiTime = (timeValue) => {
  const totalMinutes = parseTime(timeValue);

  if (totalMinutes === null) {
    return null;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:00`;
};

const formatAvailabilityTime = (timeValue) => {
  const [hours, minutes] = timeValue.split(":").map(Number);
  const period = hours >= 12 ? "PM" : "AM";

  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${period}`;
};

const formatTime = (totalMinutes) => {
  const hours = Math.floor(totalMinutes / 60) % 24;
  const minutes = totalMinutes % 60;
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")}`;
};

const getGeneratedSlots = (startTime, endTime, slotDuration, gap) => {
  const startMinutes = parseTime(startTime);
  const endMinutes = parseTime(endTime);
  const durationMinutes = Number(slotDuration);
  const gapMinutes = Number(gap);
  const slots = [];

  if (
    startMinutes === null ||
    endMinutes === null ||
    durationMinutes <= 0 ||
    gapMinutes < 0
  ) {
    return slots;
  }

  for (
    let slotStart = startMinutes;
    slotStart + durationMinutes <= endMinutes;
    slotStart += durationMinutes + gapMinutes
  ) {
    slots.push(
      `${formatTime(slotStart)}–${formatTime(slotStart + durationMinutes)}`
    );
  }

  return slots;
};

const getEventStatus = (eventDate, timeZone) =>
  eventDate >= centerNow(timeZone).date ? "Upcoming" : "Completed";

const getBookingDisplayStatus = (bookingStatus) =>
  bookingStatus === "BOOKED" ? "Booked" : "Not Booked";

const formatBookingTime = (startTime, endTime) => {
  if (!startTime || !endTime) return "—";

  return `${formatAvailabilityTime(startTime)} – ${formatAvailabilityTime(endTime)}`;
};

function AdminInterviewBooking({ onLogout }) {
  const interviewAdmin = (() => {
    try {
      return JSON.parse(localStorage.getItem("interviewAdminData") || "null") || {};
    } catch {
      return {};
    }
  })();
  // The teacher's own training. The tab shows once head office has opened it.
  const [training, setTraining] = useState(null);
  const isTeacher = interviewAdmin.role === "TEACHER";
  useEffect(() => {
    if (isTeacher) getJson("/training/me").then(setTraining, () => {});
  }, [isTeacher]);
  const [eventSlots, setEventSlots] = useState([]);
  const [centerTimeZone, setCenterTimeZone] = useState(null);
  const [teachers, setTeachers] = useState([]);
  const [teacherAssignedStudents, setTeacherAssignedStudents] = useState([]);
  const [expandedTeacherIds, setExpandedTeacherIds] = useState(new Set());
  const [teacherOptions, setTeacherOptions] = useState([]);
  const [selectedTeacher, setSelectedTeacher] = useState("");
  const [isSaved, setIsSaved] = useState(false);
  const [saveWarning, setSaveWarning] = useState("");
  const [selectedEventId, setSelectedEventId] = useState("");
  const [availabilityEventId, setAvailabilityEventId] = useState("");
  const [isCreatingEvent, setIsCreatingEvent] = useState(false);
  const [events, setEvents] = useState([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventsError, setEventsError] = useState("");
  const [isEditingEvent, setIsEditingEvent] = useState(false);
  const [newEvent, setNewEvent] = useState({
    name: "",
    date: "",
    location: "",
  });
  
  const isCentreAdmin = interviewAdmin.role === "CENTER_ADMIN";
  // The email about a new booklet request links to /admin?open=booklet-requests
  const [activeTab, setActiveTab] = useState(() =>
    isCentreAdmin &&
    new URLSearchParams(window.location.search).get("open") === "booklet-requests"
      ? "bookletRequests"
      : "parentTeacherInterview"
  );
  const [bookletRequests, setBookletRequests] = useState([]);
  const waitingBookletRequests = bookletRequests.filter(
    (request) => request.status === "pending"
  ).length;

  useEffect(() => {
    if (!isCentreAdmin) return;
    loadBookletRequests().then(setBookletRequests, (error) => console.error(error));
  }, [isCentreAdmin]);

  const [createExamCategory, setCreateExamCategory] = useState(null);
  const [createExamType, setCreateExamType] = useState(null);
  const [bookingFilters, setBookingFilters] = useState({
    event: "All",
    teacher: "All",
    className: "All",
    classYear: "All",
    status: "All",
    time: "All",
  });
  const [appliedBookingFilters, setAppliedBookingFilters] = useState({
    event: "All",
    teacher: "All",
    className: "All",
    classYear: "All",
    status: "All",
    time: "All",
  });
  const [bookings, setBookings] = useState([]);
  const [teacherAllocations, setTeacherAllocations] = useState([]);
  const [bookingClassOptions, setBookingClassOptions] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [eligibleStudents, setEligibleStudents] = useState([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [invitationFilters, setInvitationFilters] = useState({
    event: "All",
    className: "All",
    classYear: "All",
    status: "All",
  });
  const [invitationMessage, setInvitationMessage] = useState("");

  const loadEvents = async () => {
    setEventsLoading(true);
    setEventsError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/parent-teacher-interview/events?center_code=${encodeURIComponent(interviewAdmin.center_code || "")}`
      );

      if (!response.ok) {
        throw new Error(`Unable to load events (${response.status})`);
      }

      const data = await response.json();
      setCenterTimeZone(data.center_time_zone);
      setEvents(data.events || []);
    } catch (error) {
      setEventsError(error.message || "Unable to load events.");
    } finally {
      setEventsLoading(false);
    }
  };

  const loadTeacherOptions = async () => {
    if (!availabilityEventId) {
      setTeacherOptions([]);
      return;
    }

    const response = await fetch(
      `${API_BASE_URL}/parent-teacher-interview/teachers?center_code=${encodeURIComponent(
        interviewAdmin.center_code || ""
      )}`
    );

    if (!response.ok) return;

    const data = await response.json();
    setTeacherOptions(data.teachers || []);
  };
  const loadEventSlots = async (eventId) => {
  if (!eventId || eventId === "All") {
    setEventSlots([]);
    return;
  }

  try {
    const response = await fetch(
      `${API_BASE_URL}/parent-teacher-interview/slots?center_code=${encodeURIComponent(
        interviewAdmin.center_code || ""
      )}&event_id=${encodeURIComponent(eventId)}`
    );

    if (!response.ok) {
      throw new Error(
        `Unable to load event slots (${response.status})`
      );
    }

    const data = await response.json();
    setEventSlots(data.slots || []);
  } catch (error) {
    console.error("Failed to load event slots:", error);
    setEventSlots([]);
  }
};
  const loadTeacherAllocations = async () => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/parent-teacher-interview/teacher-allocations?center_code=${encodeURIComponent(interviewAdmin.center_code || "")}`
      );

      if (!response.ok) {
        throw new Error(
          `Unable to load teacher allocations (${response.status})`
        );
      }

      const data = await response.json();
      setTeacherAllocations(data.allocations || []);
    } catch (error) {
      console.error("Failed to load teacher allocations:", error);
      setTeacherAllocations([]);
    }
  };
    const loadEligibleStudents = async (eventId) => {
    if (!eventId || eventId === "All") {
      setEligibleStudents([]);
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE_URL}/parent-teacher-interview/eligible-students?center_code=${encodeURIComponent(
          interviewAdmin.center_code || ""
        )}&event_id=${encodeURIComponent(eventId)}`
      );

      if (!response.ok) {
        throw new Error(`Unable to load eligible students (${response.status})`);
      }

      const data = await response.json();
      setEligibleStudents(data.students || []);
    } catch (error) {
      console.error("Failed to load eligible students:", error);
      setEligibleStudents([]);
    }
  };
  const loadInvitations = async (eventId) => {
  if (!eventId || eventId === "All") {
    setInvitations([]);
    return;
  }

  try {
    const response = await fetch(
      `${API_BASE_URL}/parent-teacher-interview/invitations?center_code=${encodeURIComponent(
        interviewAdmin.center_code || ""
      )}&event_id=${encodeURIComponent(eventId)}`
    );

    if (!response.ok) {
      throw new Error(`Unable to load invitations (${response.status})`);
    }

    const data = await response.json();

    setInvitations(
      (data.invitations || []).map((invitation) => ({
        id: invitation.id,
        eventId: invitation.event_id,
        teacherId: invitation.teacher_id,
        teacher: invitation.teacher_name,
        studentId: invitation.student_id,
        student: invitation.student_name,
        parent: invitation.parent_email,
        className: invitation.class_name,
        classYear: invitation.class_year,
        status:
          invitation.status === "SENT"
            ? "Sent"
            : "Not Sent",
        sentAt: invitation.sent_at,
      }))
    );

    setSelectedStudentIds([]);
    setInvitationMessage("");
  } catch (error) {
    console.error("Failed to load invitations:", error);
    setInvitations([]);
  }
};

  const loadBookings = async () => {
    try {
      const teacherQuery =
        interviewAdmin.role === "TEACHER" && interviewAdmin.teacher_id
          ? `&teacher_id=${encodeURIComponent(interviewAdmin.teacher_id)}`
          : "";

      const response = await fetch(
        `${API_BASE_URL}/parent-teacher-interview/bookings?center_code=${encodeURIComponent(interviewAdmin.center_code || "")}${teacherQuery}`
      );

      if (!response.ok) {
        throw new Error(`Unable to load bookings (${response.status})`);
      }

      const data = await response.json();
      setBookings(data.bookings || []);
    } catch (error) {
      console.error("Unable to load interview bookings:", error);
      setBookings([]);
    }
  };

  const loadBookingClassOptions = async (teacherName) => {
    try {
      const selectedTeacherOption = teacherOptions.find(
        (teacher) => teacher.full_name === teacherName
      );
      const teacherQuery =
        teacherName && teacherName !== "All" && selectedTeacherOption?.id
          ? `&teacher_id=${encodeURIComponent(selectedTeacherOption.id)}`
          : "";
      const response = await fetch(
        `${API_BASE_URL}/parent-teacher-interview/classes?center_code=${encodeURIComponent(interviewAdmin.center_code || "")}${teacherQuery}`
      );

      if (!response.ok) {
        throw new Error(`Unable to load classes (${response.status})`);
      }

      const data = await response.json();
      setBookingClassOptions(data.classes || []);
    } catch (error) {
      console.error("Unable to load booking class options:", error);
      setBookingClassOptions([]);
    }
  };

  const loadTeacherAvailability = async () => {
    if (!availabilityEventId) return;

    try {
      const response = await fetch(
        `${API_BASE_URL}/parent-teacher-interview/teacher-availability?center_code=${encodeURIComponent(interviewAdmin.center_code || "")}&event_id=${availabilityEventId}`
      );

      if (!response.ok) {
        throw new Error(`Unable to load teacher availability (${response.status})`);
      }

      const data = await response.json();
      const availability = data.availability || [];

      setTeachers((currentTeachers) =>
        currentTeachers.map((teacher) => {
          const savedAvailability = availability.find(
            (record) =>
              Number(record.event_id) === Number(availabilityEventId) &&
              Number(record.teacher_id) === Number(teacher.id)
          );

          if (!savedAvailability) {
            return {
              ...teacher,
              isAvailable: true,
              startTime: "6:00 PM",
              endTime: "7:00 PM",
              slotDuration: "10",
              gap: "5",
            };
          }

          if (!savedAvailability.is_available) {
            return {
              ...teacher,
              isAvailable: false,
              startTime: "6:00 PM",
              endTime: "7:00 PM",
              slotDuration: "10",
              gap: "5",
            };
          }

          return {
            ...teacher,
            isAvailable: true,
            startTime: formatAvailabilityTime(savedAvailability.start_time),
            endTime: formatAvailabilityTime(savedAvailability.end_time),
            slotDuration: String(savedAvailability.slot_duration_minutes),
            gap: String(savedAvailability.gap_minutes),
          };
        })
      );
      setIsSaved(false);
      setSaveWarning("");
    } catch (error) {
      setIsSaved(false);
      setSaveWarning(error.message || "Unable to load teacher availability.");
    }
  };

  const loadTeacherAssignedStudents = async () => {
    if (!availabilityEventId) return;

    try {
      const response = await fetch(
        `${API_BASE_URL}/parent-teacher-interview/teacher-assigned-students?center_code=${encodeURIComponent(interviewAdmin.center_code || "")}&event_id=${availabilityEventId}`
      );

      if (!response.ok) {
        throw new Error(`Unable to load assigned students (${response.status})`);
      }

      const data = await response.json();
      setTeacherAssignedStudents(data.assignments || []);
    } catch (error) {
      console.error("Failed to load assigned students:", error);
      setTeacherAssignedStudents([]);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  useEffect(() => {
    if (interviewAdmin.role !== "TEACHER" || !interviewAdmin.teacher_id) return;

    const loggedInTeacherAllocation = teacherAllocations.find(
      (allocation) =>
        String(allocation.teacher_id) === String(interviewAdmin.teacher_id)
    );

    if (!loggedInTeacherAllocation) return;

    setBookingFilters((currentFilters) => ({
      ...currentFilters,
      teacher: loggedInTeacherAllocation.teacher_name,
    }));
    setAppliedBookingFilters((currentFilters) => ({
      ...currentFilters,
      teacher: loggedInTeacherAllocation.teacher_name,
    }));
  }, [interviewAdmin.role, interviewAdmin.teacher_id, teacherAllocations]);

  useEffect(() => {
    const loadEventTeachers = async () => {
      if (!availabilityEventId) {
        setTeachers([]);
        return;
      }

      const response = await fetch(
        `${API_BASE_URL}/parent-teacher-interview/event-teachers?center_code=${encodeURIComponent(
          interviewAdmin.center_code || ""
        )}&event_id=${encodeURIComponent(availabilityEventId)}`
      );

      if (!response.ok) return;

      const data = await response.json();
      setTeachers(data.teachers || []);
      console.log("Event teachers:", data.teachers);
      loadTeacherAvailability();
    };

    loadTeacherOptions();
    loadEventTeachers();
    loadTeacherAssignedStudents();
  }, [availabilityEventId]);

  useEffect(() => {
    if (activeTab === "bookings") {
      loadBookings();
      loadTeacherAllocations();
    }

    if (activeTab === "invitations") {
      loadTeacherAllocations();
      loadInvitations(invitationFilters.event);
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === "bookings") {
      loadBookingClassOptions(bookingFilters.teacher);
    }
  }, [activeTab, bookingFilters.teacher, teacherOptions]);

  

  const selectTeacher = (teacherId) => {
    const teacher = teacherOptions.find(
      (option) => String(option.id) === String(teacherId)
    );

    if (!teacher || teachers.some((currentTeacher) => currentTeacher.id === teacher.id)) {
      return;
    }

    setTeachers((currentTeachers) => [
      ...currentTeachers,
      {
        id: teacher.id,
        full_name: teacher.full_name,
        name: teacher.full_name,
        className: "—",
        isAvailable: true,
        startTime: "6:00 PM",
        endTime: "7:00 PM",
        slotDuration: "10",
        gap: "5",
      },
    ]);
    setExpandedTeacherIds((currentIds) => new Set([...currentIds, teacher.id]));
    setSelectedTeacher("");
    setIsSaved(false);
  };

  const updateTeacher = (teacherId, field, value) => {
    setTeachers((currentTeachers) =>
      currentTeachers.map((teacher) =>
        Number(teacher.id) === Number(teacherId)
          ? { ...teacher, [field]: value }
          : teacher
      )
    );
  };

  const toggleTeacher = (teacherId) => {
    setExpandedTeacherIds((currentIds) => {
      const nextIds = new Set(currentIds);

      if (nextIds.has(teacherId)) {
        nextIds.delete(teacherId);
      } else {
        nextIds.add(teacherId);
      }

      return nextIds;
    });
  };

  const handleSaveAvailability = async (teacher) => {
    if (!availabilityEventId || !teacher?.id) {
      setIsSaved(false);
      setSaveWarning("Please select an event and teacher before saving availability.");
      return;
    }

    const startTime = toApiTime(teacher.startTime);
    const endTime = toApiTime(teacher.endTime);

    if (!startTime || !endTime) {
      setIsSaved(false);
      setSaveWarning("Please enter valid start and end times.");
      return;
    }

    setSaveWarning("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/parent-teacher-interview/teacher-availability`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            center_code: interviewAdmin.center_code,
            event_id: Number(availabilityEventId),
            teacher_id: Number(teacher.id),
            is_available: teacher.isAvailable,
            start_time: teacher.isAvailable ? startTime : null,
            end_time: teacher.isAvailable ? endTime : null,
            slot_duration: teacher.isAvailable
              ? Number(teacher.slotDuration)
              : null,
            gap: teacher.isAvailable
              ? Number(teacher.gap)
              : null,
          }),
        }
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Failed to save teacher availability.");
      }

      setIsSaved(true);
    } catch (error) {
      setIsSaved(false);
      setSaveWarning(error.message || "Failed to save teacher availability.");
    }
  };

  const availableSlots = teachers.reduce(
    (total, teacher) =>
      total + getGeneratedSlots(
        teacher.startTime,
        teacher.endTime,
        teacher.slotDuration,
        teacher.gap
      ).length,
    0
  );

  const teacherCapacity = teachers.map((teacher) => {
    const startMinutes = parseTime(teacher.startTime);
    const endMinutes = parseTime(teacher.endTime);
    const availableDuration =
      startMinutes !== null && endMinutes !== null
        ? Math.max(0, endMinutes - startMinutes)
        : 0;
    const bookingCycle = Number(teacher.slotDuration) + Number(teacher.gap);
    const generatedTeacherSlots = teacher.isAvailable
      ? getGeneratedSlots(
          teacher.startTime,
          teacher.endTime,
          teacher.slotDuration,
          teacher.gap
        )
      : [];
    const assignedStudents = teacherAssignedStudents.find(
      (assignment) =>
        Number(assignment.teacher_id) === Number(teacher.id)
    );
    const requiredSlots = assignedStudents?.assigned_students ?? 0;

    return {
      ...teacher,
      availableDuration,
      bookingCycle,
      availableSlots: generatedTeacherSlots.length,
      requiredSlots,
      insufficient: generatedTeacherSlots.length < requiredSlots,
    };
  });

  const hasInsufficientCapacity = teacherCapacity.some(
    (teacher) => teacher.insufficient
  );

const handleSaveEvent = async () => {

  console.log("SAVE EVENT CLICKED");
  console.log("isEditingEvent:", isEditingEvent);
  console.log("selectedEventId:", selectedEventId);
  console.log("newEvent:", newEvent);

  if (hasInsufficientCapacity) {
    console.log("SAVE BLOCKED: insufficient capacity");

    setIsSaved(false);
    setSaveWarning(
      "Event cannot be saved until every teacher has enough interview slots."
    );
    return;
  }

  console.log("SAVE PASSED CAPACITY CHECK");

  setSaveWarning("");

  try {
    const isEditing = isEditingEvent && selectedEventId;

    const url = isEditing
      ? `${API_BASE_URL}/parent-teacher-interview/events/${selectedEventId}`
      : `${API_BASE_URL}/parent-teacher-interview/events`;

    const response = await fetch(url, {
      method: isEditing ? "PUT" : "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        center_code: interviewAdmin.center_code,
        name: newEvent.name,
        event_date: newEvent.date,
        location: newEvent.location,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail ||
          (isEditing
            ? "Failed to update interview event."
            : "Failed to save interview event.")
      );
    }

    setIsSaved(true);

    await loadEvents();

    // Close the edit/create modal after successful save.
    setIsEditingEvent(false);
    setIsCreatingEvent(false);
    setSelectedEventId(null);

  } catch (error) {
    console.error(
      isEditingEvent
        ? "Failed to update Parent Teacher Interview event:"
        : "Failed to save Parent Teacher Interview event:",
      error
    );

    setIsSaved(false);
    setSaveWarning(
      error.message ||
        (isEditingEvent
          ? "Failed to update interview event."
          : "Failed to save interview event.")
    );
  }
};
  const selectedEvent = events.find((event) => event.id === selectedEventId);
  const eventSummary = selectedEvent?.summary || {
    teachers: 0,
    students: 0,
    available: 0,
    booked: 0,
    notBooked: 0,
  };

  const handleCreateNewEvent = () => {
    setIsCreatingEvent(true);
    setSelectedEventId("");
    setIsSaved(false);
    setSaveWarning("");
  };

  const handleSaveNewEvent = () => {
    handleSaveEvent();
    if (!hasInsufficientCapacity) {
      setIsCreatingEvent(false);
    }
  };

  const handleOpenEvent = (eventId) => {
    setSelectedEventId(eventId);
    setIsCreatingEvent(false);
    setIsSaved(false);
    setSaveWarning("");
  };

  const handleEditEvent = (eventId) => {
    const event = events.find(
      (currentEvent) => currentEvent.id === eventId
    );

    if (!event) return;

    setSelectedEventId(eventId);

    setNewEvent({
      name: event.name,
      date: event.event_date,
      location: event.location,
    });

    setIsEditingEvent(true);
    setIsCreatingEvent(false);
  };

  const handleDeleteEvent = async (eventId) => {
    setSaveWarning("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/parent-teacher-interview/events/${eventId}?center_code=${encodeURIComponent(interviewAdmin.center_code || "")}`,
        { method: "DELETE" }
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Failed to delete interview event.");
      }

      await loadEvents();
    } catch (error) {
      setSaveWarning(error.message || "Failed to delete interview event.");
    }
  };

    const bookingRows = [
  ...bookings.map((booking) => {
    const allocation = teacherAllocations.find(
      (item) =>
        String(item.student_id ?? item.studentId) ===
        String(booking.student_id)
    );

    return {
      ...booking,
      class_name:
        booking.class_name ??
        booking.className ??
        allocation?.class_name ??
        allocation?.className ??
        "—",
    };
  }),

  ...teacherAllocations
    .filter((allocation) => {
      const allocationStudentId =
        allocation.student_id ?? allocation.studentId;

      const allocationStudentName =
        allocation.student_name ?? allocation.studentName;

      const alreadyBooked = bookings.some((booking) => {
        const sameStudent =
          allocationStudentId &&
          booking.student_id &&
          String(allocationStudentId) === String(booking.student_id);

        const sameStudentName =
          allocationStudentName &&
          booking.student_name &&
          allocationStudentName === booking.student_name;

        return sameStudent || sameStudentName;
      });

      return !alreadyBooked;
    })
    .map((allocation, index) => ({
      id: `not-booked-${allocation.student_id ?? allocation.studentId ?? allocation.student_name ?? allocation.studentName}-${index}`,
      event_id:
        bookingFilters.event !== "All"
          ? Number(bookingFilters.event)
          : null,
      event_name:
        bookingFilters.event !== "All"
          ? events.find(
              (event) => String(event.id) === String(bookingFilters.event)
            )?.name
          : "All",
      event_date: null,
      slot_id: null,
      start_time: null,
      end_time: null,
      teacher_id: allocation.teacher_id ?? allocation.teacherId,
      teacher_name: allocation.teacher_name,
      student_id: allocation.student_id ?? allocation.studentId,
      student_name: allocation.student_name ?? allocation.studentName,
      parent_email: allocation.parent_email ?? allocation.parentEmail ?? "—",
      class_name: allocation.class_name ?? allocation.className ?? "—",
      booking_status: "NOT_BOOKED",
      booked_at: null,
    })),
];

const visibleBookingRows = bookingRows.filter(
  (row) => row.start_time && row.end_time
);

const filteredBookings = visibleBookingRows.filter((booking) => {
  
  const displayStatus = getBookingDisplayStatus(booking.booking_status);

  const eventMatches =
    appliedBookingFilters.event === "All" ||
    appliedBookingFilters.event === "any" ||
    String(booking.event_id) === String(appliedBookingFilters.event);

  const teacherMatches =
    appliedBookingFilters.teacher === "All" ||
    booking.teacher_name === appliedBookingFilters.teacher;

  const classMatches =
    appliedBookingFilters.className === "All" ||
    booking.class_name === appliedBookingFilters.className;

  const classYearMatches =
    appliedBookingFilters.classYear === "All" ||
    booking.class_year === appliedBookingFilters.classYear;

  const statusMatches =
    appliedBookingFilters.status === "All" ||
    displayStatus === appliedBookingFilters.status;

  const timeMatches =
    appliedBookingFilters.time === "All";

  return (
    eventMatches &&
    teacherMatches &&
    classMatches &&
    classYearMatches &&
    statusMatches &&
    timeMatches
  );
});
console.log(
  "[INTERVIEW DEBUG] filteredBookings:",
  filteredBookings.map((booking) => ({
    id: booking.id,
    event_id: booking.event_id,
    event_name: booking.event_name,
    teacher_id: booking.teacher_id,
    teacher_name: booking.teacher_name,
    class_name: booking.class_name,
    class_year: booking.class_year,
    booking_status: booking.booking_status,
  }))
);
console.log("[FILTERED BOOKINGS RESULT]", filteredBookings);

  const bookedBookingCount = filteredBookings.filter(
    (booking) => booking.booking_status === "BOOKED"
  ).length;

  const notBookedBookingCount = filteredBookings.filter(
    (booking) => booking.booking_status === "NOT_BOOKED"
  ).length;

  const updateBookingFilter = (field, value) => {
    setBookingFilters((currentFilters) => ({
      ...currentFilters,
      [field]: value,
    }));
  };

  const submitBookingFilters = async (event) => {
    event.preventDefault();
    setAppliedBookingFilters({ ...bookingFilters });
    await loadBookings();
  };

  const downloadBookingsCsv = () => {
    const escapeCsvValue = (value) => {
      const stringValue = String(value ?? "");

      return /[",\r\n]/.test(stringValue)
        ? `"${stringValue.replace(/"/g, '""')}"`
        : stringValue;
    };
    const headers = [
      "Event Name",
      "Event Date",
      "Teacher",
      "Class",
      "Class Year",
      "Student",
      "Parent",
      "Booking Status",
      "Interview Time",
    ];
    const rows = filteredBookings.map((booking) => {
      const displayStatus = getBookingDisplayStatus(booking.booking_status);

      return [
        booking.event_name || "—",
        booking.event_date || "—",
        booking.teacher_name,
        booking.class_name || "—",
        booking.class_year || "—",
        displayStatus === "Booked" ? booking.student_name : "—",
        displayStatus === "Booked" ? booking.parent_email : "—",
        displayStatus,
        formatBookingTime(booking.start_time, booking.end_time),
      ];
    });
    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCsvValue).join(","))
      .join("\r\n");
    const downloadUrl = URL.createObjectURL(
      new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" })
    );
    const link = document.createElement("a");

    link.href = downloadUrl;
    link.download = "interview-bookings-report.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(downloadUrl);
  };

  const filteredInvitations = eligibleStudents.filter((student) => {
    const invitation = invitations.find(
      (existingInvitation) =>
        existingInvitation.studentId === student.student_id
    );

    const invitationStatus = invitation?.status || "Not Sent";

    return (
      (invitationFilters.className === "All" ||
        student.class_name === invitationFilters.className) &&
      (invitationFilters.classYear === "All" ||
        student.class_year === invitationFilters.classYear) &&
      (invitationFilters.status === "All" ||
        invitationStatus === invitationFilters.status)
    );
  });

  const toggleInvitation = (studentId) => {
    setSelectedStudentIds((currentIds) =>
      currentIds.includes(studentId)
        ? currentIds.filter((id) => id !== studentId)
        : [...currentIds, studentId]
    );
    setInvitationMessage("");
  };

  const toggleAllInvitations = () => {
    const visibleIds = filteredInvitations.map(
      (student) => student.student_id
    );

    const allVisibleSelected =
      visibleIds.length > 0 &&
      visibleIds.every((id) => selectedStudentIds.includes(id));

    setSelectedStudentIds((currentIds) =>
      allVisibleSelected
        ? currentIds.filter((id) => !visibleIds.includes(id))
        : [...new Set([...currentIds, ...visibleIds])]
    );

    setInvitationMessage("");
  };
  const eventTeacherIds = new Set(
  eventSlots.map((slot) => String(slot.teacher_id))
);

const eventTeacherAllocations = teacherAllocations.filter(
  (allocation) =>
    eventTeacherIds.has(String(allocation.teacher_id))
);


  const sendInvitations = async () => {
  if (selectedStudentIds.length === 0) {
    return;
  }

  const eventId = invitationFilters.event;

  if (!eventId || eventId === "All" || eventId === "any") {
    setInvitationMessage("Please select an event first.");
    return;
  }

  const studentIds = selectedStudentIds.filter(Boolean);

  if (studentIds.length === 0) {
    setInvitationMessage("No valid students selected.");
    return;
  }

  try {
    const response = await fetch(
      `${API_BASE_URL}/parent-teacher-interview/send-invitations`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          center_code: interviewAdmin.center_code || "",
          event_id: Number(eventId),
          student_ids: studentIds,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || "Failed to send interview invitations."
      );
    }

      await loadInvitations(eventId);

    setSelectedStudentIds([]);

    setInvitationMessage(
      `${data.sent_count} invitation${
        data.sent_count === 1 ? "" : "s"
      } sent successfully.`
    );
  } catch (error) {
    console.error(
      "Failed to send parent-teacher interview invitations:",
      error
    );

    setInvitationMessage(
      error.message || "Failed to send interview invitations."
    );
  }
};

  const handleOpenEventSetup = () => {
    window.history.pushState({}, "", "/admin-interview-booking");
    setActiveTab("setup");
  };

  const handleOpenTeacherAvailability = () => {
    setActiveTab("availability");
  };

  const bookingTeacherOptions = [
    "All",
    ...Array.from(
      new Set(
        [
          ...teacherAllocations.map(
            (allocation) => allocation.teacher_name
          ),
          ...bookings.map(
            (booking) => booking.teacher_name
          ),
        ].filter(Boolean)
      )
    ),
  ];

  const bookingClassFilterOptions = [
    "All",
    ...Array.from(
      new Set(
        [
          ...teacherAllocations.map(
            (allocation) => allocation.class_name
          ),
          ...bookings.map(
            (booking) => booking.class_name
          ),
        ].filter(Boolean)
      )
    ),
  ];

  console.log(
    "[CLASS YEAR DEBUG]",
    {
      selectedEvent: bookingFilters.event,
      selectedTeacher: bookingFilters.teacher,
      selectedClass: bookingFilters.className,
      matchingBookings: bookings
        .filter(
          (booking) =>
            (bookingFilters.event === "All" ||
              String(booking.event_id) === String(bookingFilters.event)) &&
            (bookingFilters.teacher === "All" ||
              booking.teacher_name === bookingFilters.teacher) &&
            (bookingFilters.className === "All" ||
              booking.class_name === bookingFilters.className)
        )
        .map((booking) => ({
          id: booking.id,
          event_id: booking.event_id,
          event_name: booking.event_name,
          teacher_id: booking.teacher_id,
          teacher_name: booking.teacher_name,
          class_name: booking.class_name,
          class_year: booking.class_year,
          booking_status: booking.booking_status,
        })),
    }
  );

  const bookingClassYearFilterOptions = [
    "All",
    ...Array.from(
      new Set(
        [
          ...teacherAllocations
            .filter((allocation) => {
              const eventMatches =
                bookingFilters.event === "All" ||
                String(allocation.event_id) === String(bookingFilters.event);

              const teacherMatches =
                bookingFilters.teacher === "All" ||
                allocation.teacher_name === bookingFilters.teacher;

              const classMatches =
                bookingFilters.className === "All" ||
                allocation.class_name === bookingFilters.className;

              return eventMatches && teacherMatches && classMatches;
            })
            .map((allocation) => allocation.class_year),

          ...bookings
            .filter((booking) => {
              const eventMatches =
                bookingFilters.event === "All" ||
                String(booking.event_id) === String(bookingFilters.event);

              const teacherMatches =
                bookingFilters.teacher === "All" ||
                booking.teacher_name === bookingFilters.teacher;

              const classMatches =
                bookingFilters.className === "All" ||
                booking.class_name === bookingFilters.className;

              return eventMatches && teacherMatches && classMatches;
            })
            .map((booking) => booking.class_year),
        ].filter(Boolean)
      )
    ),
  ];

  const loggedInTeacherAllocation = teacherAllocations.find(
    (allocation) =>
      String(allocation.teacher_id) === String(interviewAdmin.teacher_id)
  );
  const teacherHasInterviewAllocation =
    interviewAdmin.role !== "TEACHER" || Boolean(loggedInTeacherAllocation);

  return (
    <div className="admin-interview-page">
      <header className="admin-interview-header">
        <div className="admin-interview-header-inner">
          <div className="admin-interview-brand">
            <img
              src="https://gemkidsacademy.com.au/wp-content/uploads/2024/10/cropped-logo-4-1.png"
              alt="Gem Kids Academy"
            />
          </div>

          <div className="admin-header-info">
            <span className="admin-eyebrow">
              {interviewAdmin.role === "TEACHER" ? "Teacher" : "Admin workspace"}
            </span>

            <p className="admin-identity">
              Center: {interviewAdmin.center_code || "—"} ·{" "}
              {interviewAdmin.role === "TEACHER" ? "Teacher" : "Admin"}:{" "}
              {interviewAdmin.full_name || "—"}
            </p>

            <button
              type="button"
              className="exam-management-link"
              onClick={openExamSite}
            >
              Visit Exam Management
            </button>

            {interviewAdmin.role === "TEACHER" && (
              <button
                type="button"
                className="exam-management-link"
                onClick={openChatbotAsTeacher}
              >
                Open Chatbot
              </button>
            )}
          </div>

          <button
            type="button"
            className="admin-logout-button"
            onClick={onLogout}
          >
            Logout
          </button>
        </div>
      </header>

      <nav className="admin-tabs" aria-label="Admin interview sections">
        {(interviewAdmin.role === "TEACHER"
          ? [
              ["parentTeacherInterview", "Parent Teacher Interview"],
              ["homeworkPortal", "Homework Booking"],
              ["gamifiedQuiz", "Gamified Quiz"],
              ["studentWin", "Share a Student Win"],
              ...(training?.open ? [["training", training.left ? `Training (${training.left} to do)` : "Training"]] : []),
            ]
          : [
              ["unified", "Notifications"],
              ["parentTeacherInterview", "Parent Teacher Interview"],
              ["homeworkPortal", "Homework Booking"],
              ["gamifiedQuiz", "Gamified Quiz"],
              [
                "chatbot",
                waitingBookletRequests
                  ? `Chatbot (${waitingBookletRequests})`
                  : "Chatbot",
              ],
              ["studentWin", "Share a Student Win"],
              ["socialMedia", "Social Media"],
              ["training", "Teacher Training"],
              
              
            ]
        ).map(([tab, label]) => (
          <button
            type="button"
            key={tab}
            className={`admin-tab ${activeTab === tab ? "active" : ""}`}
            onClick={() => setActiveTab(tab)}
            aria-selected={activeTab === tab}
          >
            {label}
          </button>
        ))}
      </nav>

      <main className="admin-interview-main">
        {activeTab === "studentWin" && <StudentWinForm admin={interviewAdmin} />}

        {activeTab === "training" && (interviewAdmin.role === "TEACHER"
          ? training && <TeacherTraining training={training} onChange={setTraining} />
          : <CentreTraining centerCode={interviewAdmin.center_code} />)}

        {activeTab === "socialMedia" && interviewAdmin.role !== "TEACHER" && <SocialMediaTab />}

        {activeTab === "unified" && (
          <div className="admin-overview-grid">
            <article
              role="button"
              tabIndex="0"
              className="admin-page-intro admin-overview-card"
              onClick={() => {
                window.location.href = "/admin/notifications";
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  window.location.href = "/admin/notifications";
                }
              }}
            >
              <div className="admin-overview-icon" aria-hidden="true">
                🔔
              </div>

              <div className="admin-event-setup-content">
                <h2>Gem AI Notifications</h2>
                <p>Create and manage notifications shown when parents log in.</p>

                <span className="admin-overview-action">
                  Open Gem AI Notifications →
                </span>
              </div>
            </article>
          </div>
        )}

        {activeTab === "parentTeacherInterview" && (
          <div className="admin-overview-grid">
            {interviewAdmin.role !== "TEACHER" && (
              <>
                <article
                  role="button"
                  tabIndex="0"
                  className="admin-page-intro admin-overview-card admin-event-setup-card"
                  onClick={handleOpenEventSetup}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      handleOpenEventSetup();
                    }
                  }}
                >
                  <div className="admin-overview-icon" aria-hidden="true">
                    📅
                  </div>

                  <div className="admin-event-setup-content">
                    <h2>Event Setup</h2>
                    <p>Create and manage interview events.</p>

                    <span className="admin-overview-action">
                      Open Event Setup →
                    </span>
                  </div>
                </article>

                <article
                  role="button"
                  tabIndex="0"
                  className="admin-page-intro admin-overview-card"
                  onClick={() => setActiveTab("allocation")}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setActiveTab("allocation");
                    }
                  }}
                >
                  <div className="admin-overview-icon" aria-hidden="true">
                    👥
                  </div>

                  <div className="admin-event-setup-content">
                    <h2>Teacher Allocation</h2>
                    <p>
                      Assign teachers to classes and automatically link them to students
                      and parents.
                    </p>

                    <span className="admin-overview-action">
                      Open Teacher Allocation →
                    </span>
                  </div>
                </article>

                <article
                  role="button"
                  tabIndex="0"
                  className="admin-page-intro admin-overview-card"
                  onClick={handleOpenTeacherAvailability}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      handleOpenTeacherAvailability();
                    }
                  }}
                >
                  <div className="admin-overview-icon" aria-hidden="true">
                    🕒
                  </div>

                  <div className="admin-event-setup-content">
                    <h2>Teacher Availability</h2>
                    <p>
                      Set each teacher&apos;s available interview times and generate
                      booking slots.
                    </p>

                    <span className="admin-overview-action">
                      Open Teacher Availability →
                    </span>
                  </div>
                </article>

                <article
                  role="button"
                  tabIndex="0"
                  className="admin-page-intro admin-overview-card"
                  onClick={() => setActiveTab("invitations")}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setActiveTab("invitations");
                    }
                  }}
                >
                  <div className="admin-overview-icon" aria-hidden="true">
                    ✉️
                  </div>

                  <div className="admin-event-setup-content">
                    <h2>Send Invitations</h2>
                    <p>
                      Send booking invitations to parents for their child&apos;s
                      teacher.
                    </p>

                    <span className="admin-overview-action">
                      Open Send Invitations →
                    </span>
                  </div>
                </article>

                <article
                  role="button"
                  tabIndex="0"
                  className="admin-page-intro admin-overview-card"
                  onClick={() => setActiveTab("reminders")}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setActiveTab("reminders");
                    }
                  }}
                >
                  <div className="admin-overview-icon" aria-hidden="true">
                    🔔
                  </div>

                  <div className="admin-event-setup-content">
                    <h2>Reminders</h2>
                    <p>Manage automatic interview reminder notifications.</p>

                    <span className="admin-overview-action">
                      Open Reminders →
                    </span>
                  </div>
                </article>

                <article
                  role="button"
                  tabIndex="0"
                  className="admin-page-intro admin-overview-card"
                  onClick={() => setActiveTab("history")}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setActiveTab("history");
                    }
                  }}
                >
                  <div className="admin-overview-icon" aria-hidden="true">
                    🗂️
                  </div>

                  <div className="admin-event-setup-content">
                    <h2>Event History</h2>
                    <p>
                      View previous interview events and their historical booking
                      records.
                    </p>

                    <span className="admin-overview-action">
                      Open Event History →
                    </span>
                  </div>
                </article>
              </>
            )}

            <article
              role="button"
              tabIndex="0"
              className="admin-page-intro admin-overview-card"
              onClick={() => setActiveTab("bookings")}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setActiveTab("bookings");
                }
              }}
            >
              <div className="admin-overview-icon" aria-hidden="true">
                📋
              </div>

              <div className="admin-event-setup-content">
                <h2>Interview Bookings</h2>
                <p>View and manage parent–teacher interview bookings.</p>

                <span className="admin-overview-action">
                  Open Interview Bookings →
                </span>
              </div>
            </article>
          </div>
        )}

        {activeTab === "homeworkPortal" && (
          <div className="admin-overview-grid">
            {interviewAdmin.role !== "TEACHER" && (
            <article
              role="button"
              tabIndex="0"
              className="admin-page-intro admin-overview-card"
              onClick={() => setActiveTab("homeworkConfiguration")}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setActiveTab("homeworkConfiguration");
                }
              }}
            >
              <div className="admin-overview-icon" aria-hidden="true">
                📚
              </div>

              <div className="admin-event-setup-content">
                <h2>Homework Configuration</h2>
                <p>Configure Homework Support sessions, time slots, and booking cut-offs.</p>

                <span className="admin-overview-action">
                  Open Homework Configuration →
                </span>
              </div>
            </article>
            )}
            {interviewAdmin.role !== "TEACHER" && (
            <article
              role="button"
              tabIndex="0"
              className="admin-page-intro admin-overview-card"
              onClick={() => setActiveTab("homeworkAutomation")}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setActiveTab("homeworkAutomation");
                }
              }}
            >
              <div className="admin-overview-icon" aria-hidden="true">
                ⚙️
              </div>

              <div className="admin-event-setup-content">
                <h2>Homework Automation</h2>
                <p>Configure automatic parent invitations and Homework Support email schedules.</p>

                <span className="admin-overview-action">
                  Open Homework Automation →
                </span>
              </div>
            </article>
            )}
            <article
              role="button"
              tabIndex="0"
              className="admin-page-intro admin-overview-card"
              onClick={() => setActiveTab("homeworkWeeklyDashboard")}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setActiveTab("homeworkWeeklyDashboard");
                }
              }}
            >
              <div className="admin-overview-icon" aria-hidden="true">
                📊
              </div>

              <div className="admin-event-setup-content">
                <h2>Homework Weekly Dashboard</h2>
                <p>View weekly Homework Support attendance, responses, and slot capacity.</p>

                <span className="admin-overview-action">
                  Open Homework Weekly Dashboard →
                </span>
              </div>
            </article>
            {interviewAdmin.role !== "TEACHER" && (
            <article
              role="button"
              tabIndex="0"
              className="admin-page-intro admin-overview-card"
              onClick={() => setActiveTab("homeworkTestEmail")}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setActiveTab("homeworkTestEmail");
                }
              }}
            >
              <div className="admin-overview-icon" aria-hidden="true">
                ✉️
              </div>

              <div className="admin-event-setup-content">
                <h2>Test Email</h2>
                <p>Send a Homework Support test email to selected parents.</p>

                <span className="admin-overview-action">
                  Open Test Email →
                </span>
              </div>
            </article>
            )}
          </div>
        )}

        {activeTab === "homeworkConfiguration" && (
          <>
            <button
              type="button"
              className="admin-secondary-button"
              onClick={() => setActiveTab("homeworkPortal")}
            >
              ← Back to Homework Portal
            </button>
            <HomeworkConfiguration loggedInUser={interviewAdmin} />
          </>
        )}

        {activeTab === "homeworkAutomation" && (
          <>
            <button
              type="button"
              className="admin-secondary-button"
              onClick={() => setActiveTab("homeworkPortal")}
            >
              ← Back to Homework Portal
            </button>
            <HomeworkAutomation loggedInUser={interviewAdmin} />
          </>
        )}

        {activeTab === "homeworkWeeklyDashboard" && (
          <>
            <button
              type="button"
              className="admin-secondary-button"
              onClick={() => setActiveTab("homeworkPortal")}
            >
              ← Back to Homework Portal
            </button>
            <HomeworkWeeklyDashboard loggedInUser={interviewAdmin} />
          </>
        )}

        {activeTab === "homeworkTestEmail" && (
          <>
            <button
              type="button"
              className="admin-secondary-button"
              onClick={() => setActiveTab("homeworkPortal")}
            >
              ← Back to Homework Portal
            </button>
            <TestEmail loggedInUser={interviewAdmin} />
          </>
        )}

        {activeTab === "setup" && <>
        <button
          type="button"
          className="admin-secondary-button"
          onClick={() => setActiveTab("parentTeacherInterview")}
        >
          ← Back to Parent Teacher Interview
        </button>
        <section className="admin-existing-events-section">
          <div className="admin-section-heading">
            <div>
              
              <h2>Existing Events</h2>
            </div>
            <button
              type="button"
              className="admin-secondary-button"
              onClick={handleCreateNewEvent}
            >
              + Create New Event
            </button>
          </div>
          <div className="existing-events-table-wrap">
            {eventsLoading && <p role="status">Loading events...</p>}
            {eventsError && <p role="alert">{eventsError}</p>}
            <table className="existing-events-table">
              <thead>
                <tr>
                  <th>Event Name</th>
                  <th>Date</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr key={event.id}>
                    <td>{event.name}</td>
                    <td>{event.event_date}</td>
                    <td>{event.location}</td>
                    <td>
                      <span className={`event-status ${getEventStatus(event.event_date, centerTimeZone).toLowerCase()}`}>
                        {getEventStatus(event.event_date, centerTimeZone)}
                      </span>
                    </td>
                    <td>
                      <div className="event-action-buttons">
                        <button
                          type="button"
                          className="open-event-button"
                          onClick={() => handleOpenEvent(event.id)}
                        >
                          Open Event
                        </button>

                        {getEventStatus(event.event_date, centerTimeZone) !== "Completed" && (
                          <>
                            <button
                              type="button"
                              className="event-edit-button"
                              onClick={() => handleEditEvent(event.id)}
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              className="event-delete-button"
                              onClick={() => handleDeleteEvent(event.id)}
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {selectedEvent && !isCreatingEvent && (
          <section className="admin-event-section">
            <div className="selected-event-heading">
              <h2>{selectedEvent.name}</h2>
              <span className={`event-status ${getEventStatus(selectedEvent.event_date, centerTimeZone).toLowerCase()}`}>
                {getEventStatus(selectedEvent.event_date, centerTimeZone)}
              </span>
            </div>
            <div className="event-fields">
              <label>
                <span>Date</span>
                <input type="text" value={selectedEvent.event_date} readOnly />
              </label>
              <label>
                <span>Location</span>
                <input type="text" value={selectedEvent.location} readOnly />
              </label>
            </div>
          </section>
        )}

        {(isCreatingEvent || isEditingEvent) && (
          <div className="new-event-modal-overlay">
            <section className="new-event-modal" role="dialog" aria-modal="true" aria-labelledby="new-event-title">
              <div className="new-event-modal-header">
                <h2 id="new-event-title">
                  {isEditingEvent ? "Edit Interview Event" : "New Interview Event"}
                </h2>
                <button
                  type="button"
                  className="new-event-close-button"
                  onClick={() => {
                    setIsCreatingEvent(false);
                    setIsEditingEvent(false);
                  }}
                  aria-label="Close new event form"
                >
                  ×
                </button>
              </div>
              <div className="event-fields new-event-fields">
                <label>
                  <span>Event Name</span>
                  <input
                    type="text"
                    value={newEvent.name}
                    onChange={(event) => setNewEvent({ ...newEvent, name: event.target.value })}
                    placeholder="Event name"
                  />
                </label>
                <label>
                  <span>Date</span>
                  <input
                    type="date"
                    value={newEvent.date}
                    onChange={(event) =>
                      setNewEvent({ ...newEvent, date: event.target.value })
                    }
                  />
                </label>
                <label>
                  <span>Location</span>
                  <input
                    type="text"
                    value={newEvent.location}
                    onChange={(event) => setNewEvent({ ...newEvent, location: event.target.value })}
                    placeholder="Event location"
                  />
                </label>
              </div>
              <div className="new-event-modal-actions">
                <button
                  type="button"
                  className="admin-cancel-button"
                  onClick={() => {
                    setIsCreatingEvent(false);
                    setIsEditingEvent(false);
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="admin-save-button"
                  onClick={isEditingEvent ? handleSaveEvent : handleSaveNewEvent}
                >
                  {isEditingEvent ? "Save Changes" : "Save Event"}
                </button>
              </div>
            </section>
          </div>
        )}

        <section className="admin-summary-section">
          <div className="admin-summary-heading">
            <h2>Event Summary</h2>
            <button type="button" className="admin-save-button" onClick={handleSaveEvent}>
              Save Event
            </button>
          </div>
          <div className="summary-grid">
            <div><strong>{eventSummary.teachers}</strong><span>Teachers</span></div>
            <div><strong>{eventSummary.students}</strong><span>Students</span></div>
            <div><strong>{eventSummary.available}</strong><span>Available</span></div>
            <div><strong>{eventSummary.booked}</strong><span>Booked</span></div>
            <div><strong>{eventSummary.notBooked}</strong><span>Not Booked</span></div>
          </div>
          {isSaved && <p className="save-message" role="status">Event setup saved</p>}
          {saveWarning && <p className="capacity-save-warning" role="alert">{saveWarning}</p>}
        </section>
        </>}

        {activeTab === "availability" && (
          <section className="admin-section">
            <button
              type="button"
              className="admin-secondary-button"
              onClick={() => setActiveTab("parentTeacherInterview")}
            >
              ← Back to Parent Teacher Interview
            </button>
            <div className="admin-section-heading">
              <h2>Teacher Availability</h2>
            </div>

            <div className="teacher-selection-row">
              <span>Interview Event</span>
              <select
                value={availabilityEventId}
                onChange={(event) => setAvailabilityEventId(event.target.value)}
                aria-label="Select an interview event"
              >
                <option value="">Select an interview event</option>
                {events.map((event) => (
                  <option value={event.id} key={event.id}>
                    {event.name}
                  </option>
                ))}
              </select>
            </div>

            {teacherCapacity.map((teacher) => {
              const isExpanded = expandedTeacherIds.has(teacher.id);

              return (
              <div className="teacher-card" key={teacher.id}>
                <button
                  type="button"
                  className="teacher-row teacher-accordion-header"
                  aria-expanded={isExpanded}
                  onClick={() => toggleTeacher(teacher.id)}
                >
                  <span className="teacher-person-icon" aria-hidden="true">👤</span>
                  <strong>{teacher.full_name}</strong>
                  <span>
                    {teacher.isAvailable
                      ? `${formatAvailabilityTime(toApiTime(teacher.startTime))} – ${formatAvailabilityTime(toApiTime(teacher.endTime))}`
                      : "Unavailable"}
                  </span>
                  <span className="teacher-accordion-indicator" aria-hidden="true">
                    {isExpanded ? "▲" : "▼"}
                  </span>
                </button>

                {isExpanded && <div className="teacher-availability-content">
                <div className="teacher-availability-toggle">
                  <label>
                    <input
                      type="checkbox"
                      checked={!teacher.isAvailable}
                      onChange={(event) =>
                        updateTeacher(teacher.id, "isAvailable", !event.target.checked)
                      }
                    />
                    <span>Teacher is unavailable</span>
                  </label>
                </div>

                {teacher.isAvailable && (
                  <div className="availability-settings">
                  {[
                    ["Start time", "startTime", "time"],
                    ["End time", "endTime", "time"],
                    ["Slot Duration", "slotDuration", "number"],
                    ["Gap", "gap", "number"],
                  ].map(([label, field, type]) => (
                    <label key={field}>
                      <span>{label}</span>
                      <input
                        type={type}
                        min={type === "number" ? (field === "gap" ? "0" : "1") : undefined}
                        value={teacher[field]}
                        onChange={(event) => updateTeacher(teacher.id, field, event.target.value)}
                      />
                    </label>
                  ))}
                  </div>
                )}

                <div className="generated-slots">
                  <h3>Generated Slots</h3>
                  <div className="slot-chip-list">
                    {getGeneratedSlots(
                      teacher.startTime,
                      teacher.endTime,
                      teacher.slotDuration,
                      teacher.gap
                    ).map((slot) => (
                      <span className="slot-chip" key={slot}>{slot}</span>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  className="admin-save-button"
                  onClick={() => handleSaveAvailability(teacher)}
                >
                  Save Availability
                </button>

                {isSaved && <p className="save-message" role="status">Availability saved</p>}
                {saveWarning && <p className="capacity-save-warning" role="alert">{saveWarning}</p>}

                <div className={`capacity-summary ${teacher.insufficient ? "insufficient" : "sufficient"}`}>
                  <span>Students assigned: {teacher.requiredSlots}</span>
                  <span>Available slots: {teacher.availableSlots}</span>
                  {teacher.insufficient ? (
                    <strong>
                      ⚠ Availability insufficient
                      <small>{teacher.requiredSlots - teacher.availableSlots} additional slots required.</small>
                    </strong>
                  ) : (
                    <strong>✓ Availability sufficient</strong>
                  )}
                </div>
                </div>}
              </div>
              );
            })}
          </section>
        )}

        {activeTab === "allocation" && (
          <>
            <button
              type="button"
              className="admin-secondary-button"
              onClick={() => setActiveTab("parentTeacherInterview")}
            >
              ← Back to Parent Teacher Interview
            </button>
            <TeacherAllocation />
          </>
        )}

        {activeTab === "bookings" && (
          <>
          <button
            type="button"
            className="admin-secondary-button"
            onClick={() => setActiveTab("parentTeacherInterview")}
          >
            ← Back to Parent Teacher Interview
          </button>
          <section className="admin-bookings-section">
            <div className="admin-section-heading">
              <div>
                
                <h2>Interview Bookings</h2>
              </div>
              <button
                type="button"
                className="admin-save-button bookings-download-button"
                onClick={downloadBookingsCsv}
              >
                <span aria-hidden="true">↓</span> Download CSV
              </button>
            </div>

            <form className="booking-filters" onSubmit={submitBookingFilters}>
              {[
                [
                  "event",
                  "Event",
                  [
                    { value: "All", label: "All" },
                    ...events.map((event) => ({
                      value: String(event.id),
                      label: event.name,
                    })),
                  ],
                ],
                ["teacher", "Teacher", bookingTeacherOptions],
                ["className", "Class", bookingClassFilterOptions],
                ["classYear", "Class Year", bookingClassYearFilterOptions],
                ["status", "Booking Status", ["All", "Booked", "Not Booked"]],
              ].map(([field, label, options]) => (
                <label key={field}>
                  <span>{label}</span>
                  <select
                    value={bookingFilters[field]}
                    disabled={
                      interviewAdmin.role === "TEACHER" && field === "teacher"
                    }
                    onChange={(event) => {
                      const value = event.target.value;
                      updateBookingFilter(field, value);

                      if (field === "teacher") {
                        updateBookingFilter("className", "All");
                      }
                    }}
                  >
                    {options.map((option) => {
                      const optionValue =
                        typeof option === "string" ? option : option.value;
                      const optionLabel =
                        typeof option === "string" ? option : option.label;

                      return (
                        <option value={optionValue} key={optionValue}>
                          {optionLabel}
                        </option>
                      );
                    })}
                  </select>
                </label>
              ))}
              <button
                type="submit"
                className="admin-save-button booking-filters-submit"
              >
                Submit
              </button>
            </form>

            {!teacherHasInterviewAllocation && (
              <p className="no-bookings">
                No interview bookings have been assigned to you.
              </p>
            )}

            {teacherHasInterviewAllocation && appliedBookingFilters.status !== "Not Booked" && (
              <div className="booking-summary"> 
                <span><strong>{filteredBookings.length}</strong> Students</span> 
                <span><strong>{bookedBookingCount}</strong> Booked</span> 
                <span><strong>{notBookedBookingCount}</strong> Not Booked</span> 
              </div>
            )}

            {teacherHasInterviewAllocation && <div className="booking-table-wrap">
              <table className="booking-table">
                <thead>
                  <tr>
                    <th>Event Name</th>
                    <th>Event Date</th>
                    <th>Teacher</th>
                    <th>Class</th>
                    <th>Class Year</th>
                    <th>Student</th>
                    <th>Parent</th>
                    <th>Booking Status</th>
                    <th>Interview Time</th>
                  </tr>
                </thead>
                <tbody key={filteredBookings.map((booking) => booking.id).join("-")}>
                  {filteredBookings.map((booking) => {
                    console.log(
                      "[TABLE RENDER]",
                      booking.id,
                      booking.teacher_name,
                      booking.class_name,
                      booking.class_year
                    );

                    const displayStatus = getBookingDisplayStatus(
                      booking.booking_status
                    );

                    return (
                    <tr key={booking.id}>
                      <td>{booking.event_name || "—"}</td>

                      <td>{booking.event_date || "—"}</td>

                      <td>{booking.teacher_name}</td>

                      <td>{booking.class_name || "—"}</td>

                      <td>{booking.class_year || "—"}</td>

                      <td>
                        {displayStatus === "Booked"
                          ? booking.student_name
                          : "—"}
                      </td>

                      <td>
                        {displayStatus === "Booked"
                          ? booking.parent_email
                          : "—"}
                      </td>

                      <td>
                        <span
                          className={`booking-status ${
                            displayStatus === "Booked"
                              ? "booked"
                              : "not-booked"
                          }`}
                        >
                          {displayStatus}
                        </span>
                      </td>

                      <td>
                        {formatBookingTime(
                          booking.start_time,
                          booking.end_time
                        )}
                      </td>
                    </tr>
                    );
                  })}
                  {filteredBookings.length === 0 && (
                    <tr><td colSpan="9" className="no-bookings">No matching bookings</td></tr>
                  )}
                </tbody>
              </table>
            </div>}
          </section>
          </>
        )}

        {activeTab === "invitations" && (
          <>
          <button
            type="button"
            className="admin-secondary-button"
            onClick={() => setActiveTab("parentTeacherInterview")}
          >
            ← Back to Parent Teacher Interview
          </button>
          <section className="admin-invitations-section">
            <div className="admin-section-heading">
              <div>
                
                <h2>Send Invitations</h2>
              </div>
            </div>

            <p className="invitation-info">
              Each parent will receive the booking link for their child's allocated teacher.
            </p>

            <div className="invitation-filters">
              {[
                [
                  "event",
                  "Event",
                  [
                    { value: "All", label: "All" },
                    ...events.map((event) => ({
                      value: String(event.id),
                      label: event.name,
                    })),
                  ],
                ],
                [
                  "className",
                  "Class Name",
                  [
                    "All",
                    ...new Set(
                      eligibleStudents
                        .map((student) => student.class_name)
                        .filter(Boolean)
                    ),
                  ],
                ],
                [
                  "classYear",
                  "Class Year",
                  [
                    "All",
                    ...new Set(
                      eligibleStudents
                        .map((student) => student.class_year)
                        .filter(Boolean)
                    ),
                  ],
                ],
                ["status", "Invitation Status", ["All", "Not Sent", "Sent"]],
              ].map(([field, label, options]) => (
                <label key={field}>
                  <span>{label}</span>
                  <select
                    value={invitationFilters[field]}
                    onChange={(event) => {
                      const value = event.target.value;

                      setInvitationFilters((currentFilters) => ({
                        ...currentFilters,
                        [field]: value,
                      }));

                      setInvitationMessage("");

                      if (field === "event") {
                        loadInvitations(value);
                        loadEligibleStudents(value);
                      }
                    }}
                  >
                    {options.map((option) => {
                      const optionValue =
                        typeof option === "object" ? option.value : option;
                      const optionLabel =
                        typeof option === "object" ? option.label : option;

                      return (
                        <option value={optionValue} key={optionValue}>
                          {optionLabel}
                        </option>
                      );
                    })}
                  </select>
                </label>
              ))}
            </div>

            <div className="invitation-actions">
              <label className="select-all-control">
                <input
                  type="checkbox"
                  checked={
                    filteredInvitations.length > 0 &&
                    filteredInvitations.every((student) =>
                      selectedStudentIds.includes(student.student_id)
                    )
                  }
                  onChange={toggleAllInvitations}
                />
                <span>Select All</span>
              </label>
              <span className="selected-count">
                {selectedStudentIds.length} {selectedStudentIds.length === 1 ? "parent" : "parents"} selected
              </span>
              <button
                type="button"
                className="admin-save-button"
                onClick={sendInvitations}
                disabled={selectedStudentIds.length === 0}
              >
                Send Invitations
              </button>
            </div>

            <div className="invitation-table-wrap">
              <table className="invitation-table">
                <thead>
                  <tr>
                    <th aria-label="Select parent"></th>
                    <th>Student</th>
                    <th>Parent</th>
                    <th>Class Name</th>
                    <th>Class Year</th>
                    <th>Invitation Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInvitations.map((student) => {
                    const invitation = invitations.find(
                      (existingInvitation) =>
                        existingInvitation.studentId === student.student_id
                    );

                    const invitationStatus = invitation?.status || "Not Sent";

                    return (
                      <tr key={student.student_id}>
                        <td>
                          <input
                            type="checkbox"
                            checked={selectedStudentIds.includes(student.student_id)}
                            onChange={() => toggleInvitation(student.student_id)}
                            aria-label={`Select ${student.parent_email || student.student_name}`}
                          />
                        </td>
                        <td>{student.student_name}</td>
                        <td>{student.parent_email}</td>
                        <td>{student.class_name}</td>
                        <td>{student.class_year}</td>
                        <td>
                          <span
                            className={`invitation-status ${
                              invitationStatus === "Sent" ? "sent" : "not-sent"
                            }`}
                          >
                            {invitationStatus}
                          </span>
                        </td>
                      </tr>
                    );
                  })}

                  {filteredInvitations.length === 0 && (
                    <tr>
                      <td colSpan="6" className="no-bookings">
                        No matching parents
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {invitationMessage && <p className="invitation-success" role="status">{invitationMessage}</p>}
          </section>
          </>
        )}

        {activeTab === "reminders" && (
          <>
          <button
            type="button"
            className="admin-secondary-button"
            onClick={() => setActiveTab("parentTeacherInterview")}
          >
            ← Back to Parent Teacher Interview
          </button>
          <InterviewReminders events={events} />
          </>
        )}

        {activeTab === "history" && (
          <>
          <button
            type="button"
            className="admin-secondary-button"
            onClick={() => setActiveTab("parentTeacherInterview")}
          >
            ← Back to Parent Teacher Interview
          </button>
          <EventHistory />
          </>
        )}
        {activeTab === "gamifiedQuiz" && (
          <>
            {interviewAdmin.role === "TEACHER" && (
              <style>{`
                .admin-interview-main > .admin-overview-grid > .gamified-dashboard-card:not(:nth-of-type(9)):not(:nth-of-type(10)) {
                  display: none;
                }
              `}</style>
            )}
            <AdminGamifiedQuiz interviewAdmin={interviewAdmin} />
          </>
        )}
        {activeTab === "chatbot" && (
          <div className="admin-overview-grid">
            {/* Booklet Requests */}
            <article
              role="button"
              tabIndex="0"
              className="admin-page-intro admin-overview-card"
              onClick={() => setActiveTab("bookletRequests")}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setActiveTab("bookletRequests");
                }
              }}
            >
              <div className="admin-overview-icon" aria-hidden="true">
                📚
              </div>

              <div className="admin-event-setup-content">
                <h2>Booklet Requests</h2>
                <p>
                  {waitingBookletRequests
                    ? `${waitingBookletRequests} waiting for your answer.`
                    : "Let teachers open a booklet from another term."}
                </p>
                <span className="admin-overview-action">
                  Open Booklet Requests →
                </span>
              </div>
            </article>

            {/* Manage Term */}
            <article
              role="button"
              tabIndex="0"
              className="admin-page-intro admin-overview-card"
              onClick={() => setActiveTab("manageTerm")}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setActiveTab("manageTerm");
                }
              }}
            >
              <div className="admin-overview-icon" aria-hidden="true">
                📝
              </div>

              <div className="admin-event-setup-content">
                <h2>Manage Term</h2>
                <p>Manage chatbot terms and related content.</p>
                <span className="admin-overview-action">
                  Open Manage Term →
                </span>
              </div>
            </article>

            {/* Chatbot Login Settings */}
            <article
              role="button"
              tabIndex="0"
              className="admin-page-intro admin-overview-card"
              onClick={() => setActiveTab("chatbotLoginSettings")}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setActiveTab("chatbotLoginSettings");
                }
              }}
            >
              <div className="admin-overview-icon" aria-hidden="true">
                🔐
              </div>

              <div className="admin-event-setup-content">
                <h2>Chatbot Login Settings</h2>
                <p>Manage login settings and access for the chatbot.</p>
                <span className="admin-overview-action">
                  Open Login Settings →
                </span>
              </div>
            </article>
            {/* Chatbot Conversations */}
              <article
                role="button"
                tabIndex="0"
                className="admin-page-intro admin-overview-card"
                onClick={() => setActiveTab("chatbotConversations")}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setActiveTab("chatbotConversations");
                  }
                }}
              >
                <div className="admin-overview-icon" aria-hidden="true">
                  💬
                </div>

                <div className="admin-event-setup-content">
                  <h2>Chatbot Conversations</h2>
                  <p>View and manage chatbot conversations.</p>
                  <span className="admin-overview-action">
                    Open Conversations →
                  </span>
                </div>
              </article>
            {/* Open AI Usage */}
              <article
                role="button"
                tabIndex="0"
                className="admin-page-intro admin-overview-card"
                onClick={() => setActiveTab("openAiUsage")}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setActiveTab("openAiUsage");
                  }
                }}
              >
                <div className="admin-overview-icon" aria-hidden="true">
                  📊
                </div>

                <div className="admin-event-setup-content">
                  <h2>Open AI Usage</h2>
                  <p>View and monitor OpenAI usage and costs.</p>
                  <span className="admin-overview-action">
                    Open AI Usage →
                  </span>
                </div>
              </article>

          </div>
        )}
        {activeTab === "bookletRequests" && (
          <BookletAccessRequests
            onBack={() => setActiveTab("chatbot")}
            onLoaded={setBookletRequests}
          />
        )}
        {activeTab === "manageTerm" && (
          <ManageTerm
            interviewAdminData={interviewAdmin}
            onBack={() => setActiveTab("chatbot")}
            />
        )}
        {activeTab === "chatbotLoginSettings" && (
          <ChatbotLoginSettings
            centerCode={interviewAdmin.center_code}
            onBack={() => setActiveTab("chatbot")}
          />
        )}
        {activeTab === "chatbotConversations" && (
          <ChatbotConversationsAdmin
            centerCode={interviewAdmin.center_code}
            onBack={() => setActiveTab("chatbot")}
          />
        )}
        {activeTab === "openAiUsage" && (
          <UsageDashboard
            centerCode={interviewAdmin.center_code}
            onBack={() => setActiveTab("chatbot")}
          />
        )}
        {activeTab === "exams" && (
          <div className="admin-overview-grid">

            {/* Exam Module User Management */}
            <article
              role="button"
              tabIndex="0"
              className="admin-page-intro admin-overview-card"
              onClick={() => setActiveTab("examUserManagement")}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setActiveTab("examUserManagement");
                }
              }}
            >
              <div className="admin-overview-icon" aria-hidden="true">
                👥
              </div>

              <div className="admin-event-setup-content">
                <h2>Exam Module User Management</h2>
                <p>Manage users and exam accounts.</p>
                <span className="admin-overview-action">
                  Open User Management →
                </span>
              </div>
            </article>

            {/* Manage Classes */}
            <article
              role="button"
              tabIndex="0"
              className="admin-page-intro admin-overview-card"
              onClick={() => setActiveTab("examManageClasses")}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setActiveTab("examManageClasses");
                }
              }}
            >
              <div className="admin-overview-icon" aria-hidden="true">
                🏫
              </div>

              <div className="admin-event-setup-content">
                <h2>Manage Classes</h2>
                <p>Manage classes for your centre.</p>
                <span className="admin-overview-action">
                  Open Manage Classes →
                </span>
              </div>
            </article>

            {/* Manage Class Years */}
            <article
              className="admin-page-intro admin-overview-card"
              role="button"
              tabIndex="0"
              onClick={() => setActiveTab("examManageClassYears")}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setActiveTab("examManageClassYears");
                }
              }}
            >
              <div className="admin-overview-icon" aria-hidden="true">
                📚
              </div>

              <div className="admin-event-setup-content">
                <h2>Manage Class Years</h2>
                <p>Manage class years for your centre.</p>
                <span className="admin-overview-action">
                  Open Class Years →
                </span>
              </div>
            </article>

            {/* Create Exam */}
            <article
              className="admin-page-intro admin-overview-card"
              role="button"
              tabIndex="0"
              onClick={() => setActiveTab("examCreate")}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setActiveTab("examCreate");
                }
              }}
            >
              <div className="admin-overview-icon" aria-hidden="true">
                📝
              </div>

              <div className="admin-event-setup-content">
                <h2>Create Exam</h2>
                <p>Create and configure a new exam.</p>
                <span className="admin-overview-action">
                  Open Create Exam →
                </span>
              </div>
            </article>

          </div>
        )}
        {activeTab === "examManageClasses" && (
          <ManageClasses
            centerCode={interviewAdmin.center_code}
            onBack={() => setActiveTab("exams")}
          />
        )}
        {activeTab === "examManageClassYears" && (
          <ManageClassYears
            centerCode={interviewAdmin.center_code}
            onBack={() => setActiveTab("exams")}
          />
        )}
        {activeTab === "examUserManagement" && (
          <ExamUserManagement
            centerCode={interviewAdmin.center_code}
            onBack={() => setActiveTab("exams")}
          />
        )}
        {activeTab === "examCreate" && (
          <div
            className="exam-create-page"
            style={{
              textAlign: "center",
              padding: "30px",
            }}
          >
            <button
              type="button"
              onClick={() => setActiveTab("exams")}
            >
              ← Back to Exams
            </button>

            <h2>Create Exam</h2>

            {!createExamCategory && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "15px",
                  alignItems: "center",
                  marginTop: "25px",
                }}
              >
                <button
                  className="dashboard-button"
                  onClick={() => setCreateExamCategory("selective")}
                >
                  Selective Exam
                </button>

                <button
                  className="dashboard-button"
                  onClick={() => setCreateExamCategory("oc")}
                >
                  OC Exam
                </button>

                <button
                  className="dashboard-button"
                  onClick={() => setCreateExamCategory("foundational")}
                >
                  Foundational Exam
                </button>

                <button
                  className="dashboard-button"
                  onClick={() => setCreateExamCategory("naplan")}
                >
                  NAPLAN
                </button>
              </div>
            )}

            {createExamCategory === "selective" && !createExamType && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "15px",
                  alignItems: "center",
                  marginTop: "25px",
                }}
              >
                <button
                  className="dashboard-button"
                  onClick={() => setActiveTab("examQuizSetupThinkingSkills")}
                >
                  Thinking Skills
                </button>

                <button
                  className="dashboard-button"
                  onClick={() => setActiveTab("examQuizSetupMathematicalReasoning")}
                >
                  Mathematical Reasoning
                </button>

                <button
                  className="dashboard-button"
                  onClick={() => setActiveTab("examQuizSetupReading")}
                >
                  Reading
                </button>

                <button
                  className="dashboard-button"
                  onClick={() => setActiveTab("examQuizSetupWriting")}
                >
                  Writing
                </button>
              </div>
            )}

            {createExamCategory === "oc" && !createExamType && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "15px",
                  alignItems: "center",
                  marginTop: "25px",
                }}
              >
                <button
                  className="dashboard-button"
                  onClick={() => setActiveTab("examQuizSetupOCThinkingSkills")}
                >
                  Thinking Skills
                </button>

                <button
                  className="dashboard-button"
                  onClick={() => setActiveTab("examQuizSetupOCMathematicalReasoning")}
                >
                  Mathematical Reasoning
                </button>

                <button
                  className="dashboard-button"
                  onClick={() => setActiveTab("examQuizSetupOCReading")}
                >
                  Reading
                </button>

                <button
                  className="dashboard-button"
                  onClick={() => setActiveTab("examQuizSetupOCWriting")}
                >
                  Writing
                </button>
              </div>
            )}

            {createExamCategory === "naplan" && !createExamType && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "15px",
                  alignItems: "center",
                  marginTop: "25px",
                }}
              >
                <button
                  className="dashboard-button"
                  onClick={() => setActiveTab("examQuizSetupNAPLANNumeracy")}
                >
                  Numeracy
                </button>

                <button
                  className="dashboard-button"
                  onClick={() => setActiveTab("examQuizSetupNAPLANLanguageConventions")}
                >
                  Language Conventions
                </button>

                <button
                  className="dashboard-button"
                  onClick={() => setActiveTab("examQuizSetupNAPLANReading")}
                >
                  Reading
                </button>

                <button
                  className="dashboard-button"
                  onClick={() => setActiveTab("examQuizSetupNAPLANWriting")}
                >
                  Writing
                </button>
              </div>
            )}
          </div>
        )}
        {activeTab === "examQuizSetupThinkingSkills" && (
          <QuizSetup
            userType={interviewAdmin.role}
            centerCode={interviewAdmin.center_code}
          />
        )}
        {activeTab === "examQuizSetupMathematicalReasoning" && (
          <QuizSetup_MathematicalReasoning
            userType={interviewAdmin.role}
            centerCode={interviewAdmin.center_code}
          />
        )}
        {activeTab === "examQuizSetupReading" && (
          <QuizSetup_reading
            userType={interviewAdmin.role}
            centerCode={interviewAdmin.center_code}
          />
        )}
        {activeTab === "examQuizSetupWriting" && (
          <QuizSetup_writing
            userType={interviewAdmin.role}
            centerCode={interviewAdmin.center_code}
          />
        )}
        {activeTab === "examQuizSetupOCThinkingSkills" && (
          <QuizSetupOCThinkingSkills
            userType={interviewAdmin.role}
            centerCode={interviewAdmin.center_code}
          />
        )}
        {activeTab === "examQuizSetupOCMathematicalReasoning" && (
          <QuizSetup_OC_MathematicalReasoning
            userType={interviewAdmin.role}
            centerCode={interviewAdmin.center_code}
          />
        )}
        {activeTab === "examQuizSetupOCReading" && (
          <QuizSetup_oc_reading
            userType={interviewAdmin.role}
            centerCode={interviewAdmin.center_code}
          />
        )}
        {activeTab === "examQuizSetupOCWriting" && (
          <QuizSetup_oc_writing
            userType={interviewAdmin.role}
            centerCode={interviewAdmin.center_code}
          />
        )}
        {activeTab === "examQuizSetupNAPLANNumeracy" && (
          <QuizSetup_naplan
            examType="naplan_numeracy"
            userType={interviewAdmin.role}
            centerCode={interviewAdmin.center_code}
          />
        )}
        {activeTab === "examQuizSetupNAPLANLanguageConventions" && (
          <QuizSetup_naplan_language_conventions
            userType={interviewAdmin.role}
            centerCode={interviewAdmin.center_code}
          />
        )}
        {activeTab === "examQuizSetupNAPLANReading" && (
          <QuizSetup_naplan_reading
            examType="naplan_reading"
            userType={interviewAdmin.role}
            centerCode={interviewAdmin.center_code}
          />
        )}
        {activeTab === "examQuizSetupNAPLANWriting" && (
          <QuizSetup_naplan_writing
            userType={interviewAdmin.role}
            centerCode={interviewAdmin.center_code}
          />
        )}

        

      </main>
    </div>
  );
}

export default AdminInterviewBooking;
