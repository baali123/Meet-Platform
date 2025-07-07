"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { avatarImages } from "@/Constants";
import { toast } from "sonner";
import { FileText } from "lucide-react";

// Dialog components for transcription viewer
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog";

interface MeetingCardProps {
  title: string;
  date: string;
  icon: string;
  isPreviousMeeting?: boolean;
  buttonIcon1?: string;
  buttonText?: string;
  handleClick: () => void;
  link: string;
  hasTranscriptions?: boolean;
  transcriptions?: {
    filename: string;
    url: string;
    session_id?: string;
  }[];
}

const MeetingCard = ({
  icon,
  title,
  date,
  buttonIcon1,
  handleClick,
  link,
  buttonText,
  hasTranscriptions,
  transcriptions,
}: MeetingCardProps) => {
  const [isTranscriptionLoading, setIsTranscriptionLoading] = useState(false);
  const [transcriptionText, setTranscriptionText] = useState("");

  // Function to fetch and parse transcription content
  const fetchTranscriptionContent = async (url: string) => {
    try {
      setIsTranscriptionLoading(true);
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch transcription: ${response.status}`);
      }
      
      // Clone the response before reading it to avoid the "already used" error
      const responseClone = response.clone();
      
      // For debugging
      console.log("Transcription response headers:", Object.fromEntries([...responseClone.headers.entries()]));
      
      try {
        // Try to read as text
        const text = await response.text();
        
        // Check if the content is valid JSONL
        if (text.trim().length === 0) {
          setTranscriptionText("The transcription file is empty. No content available.");
          return;
        }
        
        // Parse JSONL (each line is a JSON object)
        const lines = text.trim().split('\n');
        
        try {
          // Try to parse each line as JSON
          const parsedLines = lines.map(line => {
            try {
              return JSON.parse(line);
            } catch (e) {
              console.warn('Error parsing line:', e, line);
              return null;
            }
          }).filter(Boolean);
          
          if (parsedLines.length === 0) {
            // If no valid JSON lines, just display the raw text
            setTranscriptionText(text);
            return;
          }
          
          // Format the transcription content for display
          const formattedText = parsedLines.map(line => {
            const speaker = line.speaker_id || 'Speaker';
            const time = line.start_ts ? new Date(line.start_ts).toLocaleTimeString() : 'Unknown time';
            return `[${time}] ${speaker}: ${line.text || ''}`;
          }).join('\n');
          
          setTranscriptionText(formattedText || "No transcription content available");
        } catch (parseError) {
          console.error("Error parsing JSONL:", parseError);
          // If JSON parsing fails, just display the raw text
          setTranscriptionText(text);
        }
      } catch (textError) {
        console.error("Error reading response as text:", textError);
        
        try {
          // Fallback: try to read as blob if text fails
          const blob = await responseClone.blob();
          const reader = new FileReader();
          reader.onload = () => {
            setTranscriptionText(reader.result as string || "Failed to read transcription content");
          };
          reader.onerror = () => {
            setTranscriptionText("Failed to read transcription content");
          };
          reader.readAsText(blob);
        } catch (blobError) {
          console.error("Error reading response as blob:", blobError);
          setTranscriptionText("Failed to read transcription content");
        }
      }
    } catch (error) {
      console.error("Error fetching transcription:", error);
      setTranscriptionText("Failed to load transcription. The file might be in an unsupported format or unavailable.");
    } finally {
      setIsTranscriptionLoading(false);
    }
  };

  return (
    <section className="flex min-h-[258px] w-full flex-col justify-between rounded-[14px] bg-[#1C1F2E] px-5 py-8 xl:max-w-[568px]">
      {/* Top section with title and metadata */}
      <article className="flex flex-col gap-5">
        <div className="flex justify-between items-center">
          <Image src={icon} alt="recording" width={28} height={28} />
          {hasTranscriptions && (
            <span className="bg-green-600 text-white text-xs px-2 py-1 rounded-full">
              Transcription Available
            </span>
          )}
        </div>
        <div className="flex justify-between">
          <div className="flex flex-col gap-2">
            <h1 className="text-xl md:text-2xl font-bold line-clamp-2">{title}</h1>
            <p className="text-sm md:text-base font-normal">{date}</p>
          </div>
        </div>
      </article>
      
      {/* Bottom section */}
      <article className="mt-6">
        {/* Buttons with profile images on the left */}
        <div className="flex justify-between items-center">
          {/* Avatar stack */}
          <div className="flex -space-x-2">
            {avatarImages.slice(0, 4).map((img, index) => (
              <Image
                key={index}
                src={img}
                alt={`attendee-${index}`}
                width={40}
                height={40}
                className="rounded-full border-2 border-[#1C1F2E]"
              />
            ))}
            {avatarImages.length > 4 && (
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-[#1E2757] text-white text-xs">
                +5
              </div>
            )}
          </div>
        </div>
        
        {/* Action buttons stacked vertically */}
        <div className="flex flex-col gap-2 mt-4">
          <Button 
            onClick={handleClick} 
            className="rounded bg-[#0E78F9] py-2 text-white hover:bg-[#0A62D0] justify-center"
          >
            <span className="mr-2">▶</span>
            {buttonText || "Play"}
          </Button>
          
          <Button
            onClick={() => {
              navigator.clipboard.writeText(link);
              toast.success("Link Copied");
            }}
            className="bg-[#1E2757] py-2 text-white hover:bg-[#2A3A6A] justify-center"
          >
            <Image
              src="/icons/copy.svg"
              alt="copy"
              width={18}
              height={18}
              className="mr-2"
            />
            Copy Link
          </Button>
          
          {/* Transcription Button */}
          {hasTranscriptions && transcriptions && transcriptions.length > 0 && (
            <Dialog>
              <DialogTrigger asChild>
                <Button
                  className="bg-[#1E2757] py-2 text-white hover:bg-[#2A3A6A] justify-center"
                  onClick={() => fetchTranscriptionContent(transcriptions[0].url)}
                >
                  <FileText size={18} className="mr-2" />
                  View Transcript
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-[#1C1F2E] text-white max-w-3xl max-h-[80vh]">
                <DialogHeader>
                  <DialogTitle className="text-xl mb-4">Transcription: {title}</DialogTitle>
                </DialogHeader>
                <div className="overflow-y-auto max-h-[60vh]">
                  {isTranscriptionLoading ? (
                    <div className="flex justify-center items-center p-10">
                      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white"></div>
                    </div>
                  ) : transcriptionText ? (
                    <pre className="whitespace-pre-wrap font-mono text-sm p-4 bg-[#252A41] rounded-md overflow-x-auto">
                      {transcriptionText}
                    </pre>
                  ) : (
                    <p className="text-center p-10">No transcription content available</p>
                  )}
                </div>
                <div className="mt-4">
                  {transcriptions.length > 1 && (
                    <div className="mb-4">
                      <h3 className="mb-2 font-medium">All Transcriptions:</h3>
                      <div className="flex flex-wrap gap-2">
                        {transcriptions.map((t, idx) => (
                          <Button 
                            key={idx} 
                            variant="outline" 
                            className="text-sm bg-[#252A41] hover:bg-[#323855] border-none"
                            onClick={() => fetchTranscriptionContent(t.url)}
                          >
                            Transcript {idx + 1}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <Button 
                      variant="outline" 
                      className="bg-[#252A41] hover:bg-[#323855] border-none"
                      onClick={() => {
                        if (transcriptions && transcriptions.length > 0) {
                          window.open(transcriptions[0].url, '_blank');
                        }
                      }}
                    >
                      Download Transcription
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </article>
    </section>
  );
};

export default MeetingCard;