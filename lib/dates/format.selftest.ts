/**
 * DT-1: the shared date helper gives the same words whatever zone the code
 * runs in. Run on its own, this file runs itself again with TZ=UTC,
 * TZ=Australia/Sydney and TZ=America/Los_Angeles and checks all three agree.
 */

import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { join } from "node:path"

import {
  formatAcceptedTime,
  formatDate,
  formatDateTime,
  formatDateTimeWithWeekday,
  formatDateWithWeekday,
  formatDayOfMonth,
  formatFlexibleDate,
  formatFlexibleDateParts,
  formatMonth,
  formatRange,
  formatTime,
  formatWeekday,
} from "@/lib/dates/format"
import { addDaysToDate, addMonthsToDate, plainDateOf, practiceDayOf } from "@/lib/dates/practice-time"

const ZONES = ["UTC", "Australia/Sydney", "America/Los_Angeles"]

function answers(): Array<[string, unknown, unknown]> {
  const sydney8am = "2026-12-27T21:00:00.000Z"
  const sydney1130pm = "2026-12-28T12:30:00.000Z"
  return [
    // 8:00 am and 11:30 pm in Sydney, from a Date, ISO text and Postgres text.
    ["8:00 am Date", formatDateTime(new Date(sydney8am)), "28 Dec 2026, 8:00 am"],
    ["8:00 am ISO text", formatDate(sydney8am), "28 Dec 2026"],
    ["8:00 am Postgres text", formatDateTime("2026-12-27 21:00:00+00"), "28 Dec 2026, 8:00 am"],
    ["Postgres text with fraction", formatDateTime("2026-12-27 21:00:00.123456+00"), "28 Dec 2026, 8:00 am"],
    ["Postgres text with +11", formatDateTime("2026-12-28 08:00:00+11"), "28 Dec 2026, 8:00 am"],
    ["text with a time and no zone is UTC", formatDateTime("2026-12-27T21:00:00"), "28 Dec 2026, 8:00 am"],
    ["8:00 am weekday", formatDateWithWeekday(new Date(sydney8am)), "Mon, 28 Dec 2026"],
    ["8:00 am time", formatTime(new Date(sydney8am)), "8:00 am"],
    ["8:00 am Sydney day", practiceDayOf(sydney8am), "2026-12-28"],
    ["11:30 pm Date", formatDateTime(new Date(sydney1130pm)), "28 Dec 2026, 11:30 pm"],
    ["11:30 pm day", formatDate(sydney1130pm), "28 Dec 2026"],
    ["11:30 pm with weekday", formatDateTimeWithWeekday(sydney1130pm), "Mon, 28 Dec 2026, 11:30 pm"],

    // Daylight saving ends 5 Apr 2026 (3:00 am AEDT back to 2:00 am AEST).
    ["before DST ends", formatDateTime("2026-04-04T15:30:00Z"), "5 Apr 2026, 2:30 am"],
    ["after DST ends", formatDateTime("2026-04-04T16:30:00Z"), "5 Apr 2026, 2:30 am"],
    ["before DST ends, zone", formatAcceptedTime(new Date("2026-04-04T15:30:00Z")), "5 Apr 2026, 2:30 am AEDT"],
    ["after DST ends, zone", formatAcceptedTime(new Date("2026-04-04T16:30:00Z")), "5 Apr 2026, 2:30 am AEST"],
    ["midnight as DST ends", formatDateTime("2026-04-04T13:00:00Z"), "5 Apr 2026, 12:00 am"],
    // Daylight saving starts 4 Oct 2026 (2:00 am AEST forward to 3:00 am AEDT).
    ["before DST starts", formatDateTime("2026-10-03T15:30:00Z"), "4 Oct 2026, 1:30 am"],
    ["after DST starts", formatDateTime("2026-10-03T16:30:00Z"), "4 Oct 2026, 3:30 am"],
    ["day before DST starts, late", formatDateTime("2026-10-03T13:59:00Z"), "3 Oct 2026, 11:59 pm"],
    ["after DST starts, zone", formatAcceptedTime(new Date("2026-10-03T16:30:00Z")), "4 Oct 2026, 3:30 am AEDT"],

    // 31 Dec to 1 Jan.
    ["31 Dec, 11:59 pm", formatDateTime("2026-12-31T12:59:00Z"), "31 Dec 2026, 11:59 pm"],
    ["1 Jan, midnight", formatDateTime("2026-12-31T13:00:00Z"), "1 Jan 2027, 12:00 am"],
    ["1 Jan month", formatMonth(new Date("2026-12-31T13:00:00Z")), "Jan 2027"],
    ["plain 31 Dec", formatDate("2026-12-31"), "31 Dec 2026"],
    ["plain 1 Jan", formatDateWithWeekday("2027-01-01"), "Fri, 1 Jan 2027"],

    // 29 Feb.
    ["29 Feb in a leap year", formatDateWithWeekday("2028-02-29"), "Tue, 29 Feb 2028"],
    ["29 Feb in another year", formatDate("2027-02-29"), ""],
    ["29 Feb instant", formatDate("2028-02-28T13:00:00Z"), "29 Feb 2028"],

    // A plain date never moves.
    ["plain date", formatDate("2027-02-15"), "15 Feb 2027"],
    ["plain date weekday", formatDateWithWeekday("2027-02-15"), "Mon, 15 Feb 2027"],
    ["plain date Sydney day", practiceDayOf("2027-02-15"), "2027-02-15"],
    ["plain date has no time", formatTime("2027-02-15"), ""],
    ["plain date with a clock", formatDateTime("2027-02-15", "09:00:00"), "15 Feb 2027, 9:00 am"],
    ["short September", formatDate("2026-09-15"), "15 Sep 2026"],
    ["weekday long", formatWeekday("2027-02-15", "long"), "Monday"],
    ["weekday letter", formatWeekday("2027-02-18", "letter"), "Th"],
    ["day of month", formatDayOfMonth("2027-02-05"), "5"],

    // Clock times.
    ["clock 9:00", formatTime("09:00:00"), "9:00 am"],
    ["clock noon", formatTime("12:00"), "12:00 pm"],
    ["clock after midnight", formatTime("00:30"), "12:30 am"],
    ["clock out of range", formatTime("25:00"), ""],

    // Month, partly known, range.
    ["month", formatMonth("2027-02"), "Feb 2027"],
    ["month from a date", formatMonth("2027-02-15"), "Feb 2027"],
    ["year only", formatFlexibleDate("2019"), "2019"],
    ["year and month", formatFlexibleDate("2019-03"), "Mar 2019"],
    ["parts", formatFlexibleDateParts({ year: 2010, month: 6, day: 4 }), "4 Jun 2010"],
    ["parts without month", formatFlexibleDateParts({ year: 2010, month: null, day: 4 }), "2010"],
    ["range in one year", formatRange("2027-02-15", "2027-02-21"), "15 Feb – 21 Feb 2027"],
    ["range ongoing", formatRange("2026-07-01", null), "1 Jul 2026 – ongoing"],
    ["range one day", formatRange("2026-12-12", "2026-12-12"), "12 Dec 2026"],
    ["range across years", formatRange("2026-12-28", "2027-01-03"), "28 Dec 2026 – 3 Jan 2027"],
    ["agreement accepted", formatAcceptedTime(new Date("2026-12-17T21:21:00Z")), "18 Dec 2026, 8:21 am AEDT"],

    // Empty and unreadable give one answer.
    ["empty text", formatDate(""), ""],
    ["blank text", formatDateTime("   "), ""],
    ["null", formatDateWithWeekday(null), ""],
    ["undefined", formatMonth(undefined), ""],
    ["unreadable text", formatDate("not a date"), ""],
    ["unreadable month", formatDate("2026-13-01"), ""],
    ["unreadable Date", formatDateTime(new Date("nope")), ""],
    ["unreadable accepted time", formatAcceptedTime(new Date("nope")), ""],
    ["unreadable Sydney day", practiceDayOf("31/12/2026"), ""],

    // Date sums on a plain date.
    ["one day on", addDaysToDate("2026-12-31", 1), "2027-01-01"],
    ["one day before a leap day", addDaysToDate("2028-03-01", -1), "2028-02-29"],
    ["one day before, across DST", addDaysToDate("2026-04-05", -1), "2026-04-04"],
    ["months on", addMonthsToDate("2026-03-01", 3), "2026-06-01"],
    ["months past month end roll on", addMonthsToDate("2026-01-31", 1), "2026-03-03"],
    ["plain day of a local date", plainDateOf(new Date(2026, 9, 4, 12)), "2026-10-04"],
  ]
}

if (process.env.DATES_SELFTEST_CHILD) {
  const results = answers()
  for (const [label, actual, expected] of results) assert.deepEqual(actual, expected, `${label} (TZ=${process.env.TZ})`)
  console.log(JSON.stringify(results.map(([label, actual]) => [label, actual])))
} else {
  const outputs = ZONES.map((zone) => {
    const output = execFileSync(join(process.cwd(), "node_modules/.bin/tsx"), [__filename], {
      env: { ...process.env, TZ: zone, DATES_SELFTEST_CHILD: "1" },
      encoding: "utf8",
    })
    const zoneAnswers = JSON.parse(output.trim().split("\n").pop() ?? "[]") as Array<[string, unknown]>
    console.log(`TZ=${zone}: ${zoneAnswers.length} answers ok`)
    return JSON.stringify(zoneAnswers)
  })
  assert.equal(outputs[1], outputs[0], "Sydney and UTC give the same answers")
  assert.equal(outputs[2], outputs[0], "Los Angeles and UTC give the same answers")
  console.log("format.selftest.ts: ok")
}
