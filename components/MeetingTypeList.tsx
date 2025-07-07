"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import HomeCard from "./HomeCard";
import { Call, useStreamVideoClient } from "@stream-io/video-react-sdk";
import { useUser } from "@clerk/nextjs";
import Loader from "./Loader";
import { Textarea } from "./ui/textarea";
import ReactDatePicker from "react-datepicker";
import { toast } from "sonner";
import { Input } from "./ui/input";
import MeetingModal from "./MeetingModal";
import "react-datepicker/dist/react-datepicker.css";

const initialValues = {
  dateTime: new Date(),
  description: "",
  link: "",
};

const MeetingTypeList = () => {
  const router = useRouter();
  const [meetingState, setMeetingState] = useState<
    "isScheduleMeeting" | "isJoiningMeeting" | "isInstantMeeting" | undefined
  >(undefined);
  const [values, setValues] = useState(initialValues);
  const [callDetail, setCallDetail] = useState<Call>();
  const client = useStreamVideoClient();
  const { user } = useUser();

  // Function to validate if the selected date/time is in the past
  const isDateTimeValid = (dateTime: Date): boolean => {
    const now = new Date();
    return dateTime > now;
  };

  // Function to get the next valid time slot (in 15-minute intervals)
  const getNextValidTimeSlot = () => {
    const now = new Date();
    const minutes = now.getMinutes();
    const roundUpMinutes = Math.ceil(minutes / 15) * 15;

    // Create a new date with rounded up minutes
    const nextSlot = new Date(now);
    nextSlot.setMinutes(roundUpMinutes);
    nextSlot.setSeconds(0);
    nextSlot.setMilliseconds(0);

    // If we're already at or past the 45-minute mark, roll over to the next hour
    if (minutes > 45) {
      nextSlot.setHours(now.getHours() + 1);
      nextSlot.setMinutes(0);
    }

    return nextSlot;
  };

  // Handle date change with validation
  const handleDateTimeChange = (date: Date | null) => {
    if (!date) return;

    const now = new Date();
    const nextValidSlot = getNextValidTimeSlot();

    // If selected date is today
    if (date.toDateString() === now.toDateString()) {
      // If time is before the next valid slot
      if (date < nextValidSlot) {
        // Set time to next valid slot
        toast.info(
          "Selected time adjusted to the next available 15-minute slot"
        );
        const adjustedDate = new Date(date);
        adjustedDate.setHours(nextValidSlot.getHours());
        adjustedDate.setMinutes(nextValidSlot.getMinutes());
        setValues({ ...values, dateTime: adjustedDate });
        return;
      }
    }
    // If date is in the past
    else if (date < now) {
      toast.error(
        "Cannot schedule meetings in the past. Please select a future date and time."
      );
      return;
    }

    setValues({ ...values, dateTime: date });
  };

  const createMeeting = async () => {
    if (!client || !user) return;
    try {
      if (!values.dateTime) {
        toast.error("Please select a date and time");
        return;
      }

      // Get the current time and next valid time slot
      const now = new Date();
      const nextValidSlot = getNextValidTimeSlot();

      // Validate date/time again before creating the meeting
      if (values.dateTime < now) {
        toast.error(
          "Cannot schedule meetings in the past. Please select a future date and time."
        );
        return;
      }

      // If it's today and time is earlier than next valid slot, show error
      if (
        values.dateTime.toDateString() === now.toDateString() &&
        values.dateTime < nextValidSlot
      ) {
        toast.error(
          `Please select a time after ${nextValidSlot.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}`
        );
        return;
      }

      const id = crypto.randomUUID();
      const call = client.call("default", id);
      if (!call) throw new Error("Failed to create meeting");

      const startsAt =
        values.dateTime.toISOString() || new Date(Date.now()).toISOString();
      const description = values.description || "Instant Meeting";

      await call.getOrCreate({
        data: {
          settings_override: {
            transcription: {
              language: "en",
              mode: "available",
            },
          },
          starts_at: startsAt,
          custom: {
            description,
          },
        },
      });

      setCallDetail(call);
      if (!values.description) {
        router.push(`/meeting/${call.id}`);
      }
      toast.success("Meeting Created");
    } catch (error) {
      console.error(error);
      toast.error("Failed to create Meeting");
    }
  };

  if (!client || !user) return <Loader />;

  const meetingLink = `${process.env.NEXT_PUBLIC_BASE_URL}/meeting/${callDetail?.id}`;

  return (
    <section className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
      <HomeCard
        img="/icons/add-meeting.svg"
        title="New Meeting"
        description="Start an instant meeting"
        handleClick={() => setMeetingState("isInstantMeeting")}
      />
      <HomeCard
        img="/icons/join-meeting.svg"
        title="Join Meeting"
        description="via invitation link"
        className="bg-[#0E78F9]"
        handleClick={() => setMeetingState("isJoiningMeeting")}
      />
      <HomeCard
        img="/icons/schedule.svg"
        title="Schedule Meeting"
        description="Plan your meeting"
        className="bg-[#830EF9]"
        handleClick={() => setMeetingState("isScheduleMeeting")}
      />
      <HomeCard
        img="/icons/recordings.svg"
        title="View Recordings"
        description="Meeting Recordings"
        className="bg-[#F9A90E]"
        handleClick={() => router.push("/recordings")}
      />

      {!callDetail ? (
        <MeetingModal
          isOpen={meetingState === "isScheduleMeeting"}
          onClose={() => setMeetingState(undefined)}
          title="Create Meeting"
          handleClick={createMeeting}
          dialogTitle="Schedule a Meeting" // Added for accessibility
          buttonText="Schedule Meeting"
        >
          <div className="flex flex-col gap-2.5">
            <label className="text-base font-normal leading-[22.4px] text-sky-2">
              Add a description
            </label>
            <Textarea
              className="border-none bg-[#252A41] focus-visible:ring-0 focus-visible:ring-offset-0"
              onChange={(e) =>
                setValues({ ...values, description: e.target.value })
              }
            />
          </div>
          <div className="flex w-full flex-col gap-2.5">
            <label className="text-base font-normal leading-[22.4px] text-sky-2">
              Select Date and Time
            </label>
            <ReactDatePicker
              selected={values.dateTime}
              onChange={handleDateTimeChange}
              showTimeSelect
              timeFormat="HH:mm"
              timeIntervals={15}
              timeCaption="time"
              dateFormat="MMMM d, yyyy h:mm aa"
              className="w-full rounded bg-[#252A41] p-2 text-white h-10 focus:outline-none focus:ring-1 focus:ring-[#0E78F9] border-none"
              calendarClassName="bg-[#1C1F2E] border-[#252A41] text-white"
              popperClassName="react-datepicker-dark"
              wrapperClassName="w-full"
              minDate={new Date()} // This prevents selecting past dates
              {...(values.dateTime.toDateString() === new Date().toDateString()
                ? {
                    // For today, restrict to time slots from now to end of day
                    minTime: getNextValidTimeSlot(),
                    maxTime: new Date(new Date().setHours(23, 45)),
                  }
                : {
                    // For future dates, allow full day selection in 15-min intervals
                    minTime: new Date(new Date().setHours(0, 0)),
                    maxTime: new Date(new Date().setHours(23, 45)),
                  })}
            />
          </div>
        </MeetingModal>
      ) : (
        <MeetingModal
          isOpen={meetingState === "isScheduleMeeting"}
          onClose={() => setMeetingState(undefined)}
          title="Meeting Created"
          handleClick={() => {
            navigator.clipboard.writeText(meetingLink);
            toast.success("Link Copied");
          }}
          image={"/icons/checked.svg"}
          buttonIcon="/icons/copy.svg"
          className="text-center"
          buttonText="Copy Meeting Link"
          dialogTitle="Meeting Successfully Created" // Added for accessibility
        />
      )}

      <MeetingModal
        isOpen={meetingState === "isJoiningMeeting"}
        onClose={() => setMeetingState(undefined)}
        title="Type the link here"
        className="text-center"
        buttonText="Join Meeting"
        handleClick={() => router.push(values.link)}
        dialogTitle="Join Meeting" // Added for accessibility
      >
        <Input
          placeholder="Meeting link"
          onChange={(e) => setValues({ ...values, link: e.target.value })}
          className="border-none bg-[#252A41] focus-visible:ring-0 focus-visible:ring-offset-0"
        />
      </MeetingModal>

      <MeetingModal
        isOpen={meetingState === "isInstantMeeting"}
        onClose={() => setMeetingState(undefined)}
        title="Start an Instant Meeting"
        className="text-center"
        buttonText="Start Meeting"
        handleClick={createMeeting}
        dialogTitle="Start Instant Meeting" // Added for accessibility
      />
    </section>
  );
};

export default MeetingTypeList;
