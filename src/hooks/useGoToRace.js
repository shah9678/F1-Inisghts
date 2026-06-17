import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { getRaceSession } from '../api/openf1.js'

/**
 * Returns { go, pending } where go(meetingKey) resolves the meeting's
 * headline race session and navigates to /session/:key.
 * `pending` is the meeting_key currently resolving (for per-card spinners).
 */
export function useGoToRace() {
  const navigate = useNavigate()
  const [pending, setPending] = useState(null)

  const go = useCallback(async (meetingKey) => {
    setPending(meetingKey)
    try {
      const race = await getRaceSession(meetingKey)
      if (race) navigate(`/session/${race.session_key}`)
      else alert('No race session is available for this meeting yet.')
    } catch (e) {
      alert(e.message || 'Could not open this race.')
    } finally {
      setPending(null)
    }
  }, [navigate])

  return { go, pending }
}
