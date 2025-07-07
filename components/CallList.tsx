// Updated CallList.tsx with transcription support
"use client";

import { Call, CallRecording } from "@stream-io/video-react-sdk";
import Loader from "./Loader";
import { useGetCalls } from "@/hooks/useGetCalls";
import MeetingCard from "./MeetingCard";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

// Define a custom interface for transcriptions since the SDK types seem to be missing properties
interface StreamTranscription {
  filename: string;
  url: string;
  // Add any other properties that might be present
}

// Define a type that extends CallRecording with transcriptions
interface EnhancedCallRecording extends Omit<CallRecording, "id"> {
  transcriptions?: StreamTranscription[];
  hasTranscriptions?: boolean;
  // We need a unique identifier for each recording
  uniqueId: string;
}

// Helper function to safely format dates
const formatDate = (
  dateValue: Date | string | number | null | undefined
): string => {
  if (!dateValue) return "";
  try {
    if (typeof dateValue === "string") return dateValue;
    if (typeof dateValue === "number")
      return new Date(dateValue).toLocaleString();
    if (dateValue instanceof Date && !isNaN(dateValue.getTime())) {
      return dateValue.toLocaleString();
    }
    return String(dateValue);
  } catch (error) {
    console.error("Error formatting date:", error);
    return "";
  }
};

const CallList = ({ type }: { type: "ended" | "upcoming" | "recordings" }) => {
  const router = useRouter();
  const { endedCalls, upcomingCalls, callRecordings, isLoading } =
    useGetCalls();
  const [recordings, setRecordings] = useState<EnhancedCallRecording[]>([]);

  const getCalls = () => {
    switch (type) {
      case "ended":
        return endedCalls;
      case "recordings":
        return recordings;
      case "upcoming":
        return upcomingCalls;
      default:
        return [];
    }
  };

  const getNoCallsMessage = () => {
    switch (type) {
      case "ended":
        return "No Previous Calls";
      case "upcoming":
        return "No Upcoming Calls";
      case "recordings":
        return "No Recordings";
      default:
        return "";
    }
  };

  useEffect(() => {
    const fetchRecordingsAndTranscriptions = async () => {
      try {
        if (!callRecordings || callRecordings.length === 0) return;

        // Fetch recordings
        const callData = await Promise.all(
          callRecordings.map(async (meeting) => {
            try {
              const recordingsData = await meeting.queryRecordings();

              // For each call, also fetch transcriptions
              const transcriptionsData = await meeting
                .queryTranscriptions()
                .catch(() => ({ transcriptions: [] }));

              // Return enhanced data with both recordings and transcriptions
              return {
                call: meeting,
                recordings: recordingsData.recordings,
                transcriptions: transcriptionsData.transcriptions || [],
              };
            } catch (error) {
              console.error("Error fetching data for meeting:", error);
              return { call: meeting, recordings: [], transcriptions: [] };
            }
          })
        );

        // Process the data to create enhanced recordings
        const enhancedRecordings = callData
          .filter((data) => data.recordings.length > 0)
          .flatMap((data) => {
            return data.recordings.map((recording, index) => {
              // Use any available identifier to match transcriptions with recordings
              // Using a simple approach of assigning all transcriptions to all recordings from the same call
              const matchingTranscriptions = data.transcriptions;

              // Generate a unique ID for this recording
              const uniqueId = `recording-${Date.now()}-${Math.random()
                .toString(36)
                .substring(2, 9)}-${index}`;

              // Create enhanced recording object with a safe cast
              const enhancedRecording: EnhancedCallRecording = {
                ...recording,
                uniqueId,
                transcriptions: matchingTranscriptions,
                hasTranscriptions: matchingTranscriptions.length > 0,
              };

              return enhancedRecording;
            });
          });

        setRecordings(enhancedRecordings);
      } catch (error) {
        console.error("Error fetching recordings and transcriptions:", error);
        toast.error("Try again later, Limit Exceeds");
      }
    };

    if (type === "recordings") {
      fetchRecordingsAndTranscriptions();
    }
  }, [type, callRecordings]);

  if (isLoading) return <Loader />;

  const calls = getCalls();
  const noCallsMessage = getNoCallsMessage();

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      {calls && calls.length > 0 ? (
        calls.map((meeting, index) => {
          // Determine if this is a Call or EnhancedCallRecording
          const isCall = (meeting as Call).id !== undefined;
          const isRecording = type === "recordings";

          // Generate a key based on the type of meeting
          const key = isCall
            ? `call-${(meeting as Call).id}`
            : `recording-${
                (meeting as EnhancedCallRecording).uniqueId || index
              }`;

          return (
            <MeetingCard
              key={key}
              icon={
                type === "ended"
                  ? "/icons/previous.svg"
                  : type === "upcoming"
                  ? "/icons/upcoming.svg"
                  : "/icons/recordings.svg"
              }
              title={
                isCall
                  ? (meeting as Call).state?.custom?.description ||
                    "No Description"
                  : (meeting as EnhancedCallRecording).filename?.substring(
                      0,
                      20
                    ) || "No Description"
              }
              // Format date safely
              date={
                isCall
                  ? (meeting as Call).state?.startsAt?.toLocaleString() || ""
                  : formatDate((meeting as EnhancedCallRecording).start_time)
              }
              isPreviousMeeting={type === "ended"}
              link={
                isCall
                  ? `${process.env.NEXT_PUBLIC_BASE_URL}/meeting/${
                      (meeting as Call).id
                    }`
                  : (meeting as EnhancedCallRecording).url
              }
              buttonIcon1={isRecording ? "/icons/play.svg" : undefined}
              buttonText={isRecording ? "Play" : "Start"}
              handleClick={
                isCall
                  ? () => router.push(`/meeting/${(meeting as Call).id}`)
                  : () =>
                      router.push(`${(meeting as EnhancedCallRecording).url}`)
              }
              // Pass transcriptions data only for recordings
              hasTranscriptions={
                isRecording
                  ? (meeting as EnhancedCallRecording).hasTranscriptions
                  : undefined
              }
              transcriptions={
                isRecording
                  ? (meeting as EnhancedCallRecording).transcriptions
                  : undefined
              }
            />
          );
        })
      ) : (
        <h1 className="text-2xl font-bold text-white">{noCallsMessage}</h1>
      )}
    </div>
  );
};

export default CallList;
