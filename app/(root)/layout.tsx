import React, { ReactNode } from 'react'
import "./datepicker.css"
import StreamVideoProvider from '@/Providers/StreamClientProvider'

const RootLayout = ({children}: {children : ReactNode}) => {
  return (
    <main>
        <StreamVideoProvider>
        {children}
        </StreamVideoProvider>
    </main>
  )
}

export default RootLayout