"use client"

import { useState } from "react"
import { useUser } from "@clerk/nextjs"
import { StreamCall, StreamTheme } from "@stream-io/video-react-sdk"
import { useParams } from "next/navigation"
import { Loader } from "lucide-react"

import { useGetCallById } from "@/hooks/UseGetCallById"
import Alert from "@/components/Alert"
import MeetingSetup from "@/components/MeetingSetup"
import MeetingRoom from "@/components/MeetingRoom"

const MeetingPage = () => {
  const params = useParams<{ id: string }>()
  console.log("params", params)

  const { isLoaded, user } = useUser()

  // Extract id and provide fallback
  const id = params?.id
  const { call, isCallLoading } = useGetCallById(id || "")

  const [isSetupComplete, setIsSetupComplete] = useState(false)

  // Show loader while data is loading
  if (!isLoaded || isCallLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader className="animate-spin" size={48} />
      </div>
    )
  }

  // Handle missing id parameter
  if (!id) {
    return <p className="text-center text-3xl font-bold text-white">Invalid Meeting ID</p>
  }

  // Handle call not found
  if (!call) {
    return <p className="text-center text-3xl font-bold text-white">Call Not Found</p>
  }

  // Check if user is allowed to join the call
  const notAllowed = call.type === "invited" && (!user || !call.state.members.find((m) => m.user.id === user.id))

  if (notAllowed) {
    return <Alert title="You are not allowed to join this meeting" />
  }

  return (
    <main className="h-screen w-full">
      <StreamCall call={call}>
        <StreamTheme>
          {!isSetupComplete ? <MeetingSetup setIsSetupComplete={setIsSetupComplete} /> : <MeetingRoom />}
        </StreamTheme>
      </StreamCall>
    </main>
  )
}

export default MeetingPage
