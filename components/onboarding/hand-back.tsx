"use client"

import { createContext, useContext } from "react"

import { Button, ButtonRow } from "@/components/shared/buttons"

const OnThisDevice = createContext(false)

/** True when the client is using the practitioner's own device (CP-14). */
export const useOnThisDevice = () => useContext(OnThisDevice)

/** Round the client's page on the practitioner's device. The button only leads to the password. */
export function HandBack({ children }: { children: React.ReactNode }) {
  return (
    <OnThisDevice.Provider value>
      {children}
      <footer className="mx-auto w-full max-w-lg px-4 pt-8 pb-12">
        <ButtonRow
          main={
            <Button kind="secondary" href="/login">
              Practitioner sign in
            </Button>
          }
        />
      </footer>
    </OnThisDevice.Provider>
  )
}
