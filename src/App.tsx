import { useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ensureLibrary } from './db/seed'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { db } from './db/schema'
import Welcome from './screens/Welcome'
import ImportFlow from './screens/ImportFlow'
import Home from './screens/Home'
import Workout from './screens/Workout'
import Summary from './screens/Summary'
import History from './screens/History'
import SessionDetail from './screens/SessionDetail'
import ExerciseHistory from './screens/ExerciseHistory'
import Program from './screens/Program'
import ProgramDay from './screens/ProgramDay'
import ExerciseSettings from './screens/ExerciseSettings'
import ExercisePicker from './screens/ExercisePicker'
import Settings from './screens/Settings'
import You from './screens/You'
import CheckIn from './screens/CheckIn'
import GoalScreen from './screens/GoalScreen'
import Coach from './screens/Coach'
import Programs from './screens/Programs'

export default function App() {
  const programs = useLiveQuery(() => db.programs.count())
  const { pathname } = useLocation()
  const hasProgram = !!programs
  useEffect(() => {
    if (hasProgram) ensureLibrary()
  }, [hasProgram])
  if (programs === undefined) return <div className="screen" />

  // First open on this phone: onboarding only.
  if (programs === 0 && !pathname.startsWith('/welcome') && !pathname.startsWith('/import')) {
    return <Navigate to="/welcome" replace />
  }

  return (
    <Routes>
      <Route path="/welcome" element={<Welcome />} />
      <Route path="/import" element={<ImportFlow />} />
      <Route path="/" element={<Home />} />
      <Route path="/workout/:sessionId" element={<Workout />} />
      <Route path="/summary/:sessionId" element={<Summary />} />
      <Route path="/history" element={<History />} />
      <Route path="/history/exercises" element={<History tab="exercises" />} />
      <Route path="/session/:sessionId" element={<SessionDetail />} />
      <Route path="/exercise/:exerciseId" element={<ExerciseHistory />} />
      <Route path="/program" element={<Program />} />
      <Route path="/programs" element={<Programs />} />
      <Route path="/program/day/:dayId" element={<ProgramDay />} />
      <Route path="/program/day/:dayId/item/:itemId" element={<ExerciseSettings />} />
      <Route path="/program/day/:dayId/pick" element={<ExercisePicker />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="/you" element={<You />} />
      <Route path="/you/checkin" element={<CheckIn />} />
      <Route path="/you/checkin/:entryId" element={<CheckIn />} />
      <Route path="/you/goal" element={<GoalScreen />} />
      <Route path="/coach" element={<Coach />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
