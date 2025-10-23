import React, { useEffect, useMemo, useState } from 'react'
import { v4 as uuidv4 } from 'uuid'
import { motion } from 'framer-motion'
import { Plus, Users, Trophy, Shield, Copy, Save, Trash2, ChevronRight, Loader2 } from 'lucide-react'

type Player = { id: string; name: string; position?: string; club?: string; price?: number }
type Team = { id: string; name: string; owner: string; players: string[] }
type League = { id: string; name: string; code: string; owner: string; createdAt: number; members?: string[] }
type GameweekPoints = Record<string, number>

const store = {
  read<T>(key: string, fallback: T): T {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback } catch { return fallback }
  },
  write<T>(key: string, value: T) { localStorage.setItem(key, JSON.stringify(value)) },
}
const LS_LEAGUES = 'fantasy_leagues'
const LS_TEAMS = 'fantasy_teams'
const LS_PLAYERS = 'fantasy_players'
const gwKey = (leagueId: string, gwNumber: number) => `fantasy_gw_${leagueId}_${gwNumber}`
const slug = () => Math.random().toString(36).slice(2, 8).toUpperCase()

function usePersistentState<T>(key: string, initial: T) {
  const [val, setVal] = useState<T>(() => store.read<T>(key, initial))
  useEffect(() => { store.write<T>(key, val) }, [key, val])
  return [val, setVal] as const
}

function computeTeamPoints(team: Team, gameweeks: Record<number, GameweekPoints>) {
  const sums: Record<number, number> = {}
  for (const [gwStr, points] of Object.entries(gameweeks)) {
    const gw = Number(gwStr)
    sums[gw] = team.players.reduce((acc, pid) => acc + (points[pid] || 0), 0)
  }
  const total = Object.values(sums).reduce((a, b) => a + b, 0)
  return { perGW: sums, total }
}
function sortStandings(teams: Team[], gameweeks: Record<number, GameweekPoints>) {
  return teams.map(t => ({ team: t, ...computeTeamPoints(t, gameweeks) })).sort((a, b) => b.total - a.total)
}

export default function FantasyLeagueWidget({ firebaseConfig }: { firebaseConfig?: any }) {
  const [userId] = useState<string>(() => {
    const k = 'fantasy_user_id'
    const existing = store.read<string | null>(k, null)
    if (existing) return existing
    const id = uuidv4(); store.write(k, id); return id
  })

  const [leagues, setLeagues] = usePersistentState<League[]>(LS_LEAGUES, [])
  const [teamsMap, setTeamsMap] = usePersistentState<Record<string, Team[]>>(LS_TEAMS, {})
  const [playersMap, setPlayersMap] = usePersistentState<Record<string, Player[]>>(LS_PLAYERS, {})
  const [gameweeksMap, setGameweeksMap] = useState<Record<string, Record<number, GameweekPoints>>>({})
  const [activeLeagueId, setActiveLeagueId] = useState<string | null>(null)

  const activeLeague = useMemo(() => leagues.find(l => l.id === activeLeagueId) || null, [leagues, activeLeagueId])
  const teams = useMemo(() => (activeLeagueId ? (teamsMap[activeLeagueId] || []) : []), [teamsMap, activeLeagueId])
  const players = useMemo(() => (activeLeagueId ? (playersMap[activeLeagueId] || []) : []), [playersMap, activeLeagueId])
  const gameweeks = useMemo(() => (activeLeagueId ? (gameweeksMap[activeLeagueId] || {}) : {}), [gameweeksMap, activeLeagueId])

  // Init GW cache (local only)
  useEffect(() => {
    if (!activeLeagueId) return
    const all: Record<number, GameweekPoints> = {}
    for (let n = 1; n <= 38; n++) {
      const p = store.read<GameweekPoints | null>(gwKey(activeLeagueId, n), null)
      if (p) all[n] = p
    }
    setGameweeksMap(prev => ({ ...prev, [activeLeagueId]: all }))
  }, [activeLeagueId])

  // UI state
  const [newLeagueName, setNewLeagueName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [myTeamName, setMyTeamName] = useState('')
  const [newPlayer, setNewPlayer] = useState({ name: '', position: 'MID', club: '', price: 5.0 })
  const [draftPick, setDraftPick] = useState('')
  const [gwNumber, setGwNumber] = useState<number>(1)
  const [playerPointsInput, setPlayerPointsInput] = useState('')

  function saveLeague(l: League) {
    setLeagues(prev => {
      const exists = prev.some(x => x.id === l.id)
      return exists ? prev.map(x => (x.id === l.id ? l : x)) : [...prev, l]
    })
  }
  function saveTeams(leagueId: string, arr: Team[]) { setTeamsMap(prev => ({ ...prev, [leagueId]: arr })) }
  function savePlayers(leagueId: string, arr: Player[]) { setPlayersMap(prev => ({ ...prev, [leagueId]: arr })) }
  function saveGW(leagueId: string, number: number, points: GameweekPoints) {
    setGameweeksMap(prev => ({ ...prev, [leagueId]: { ...(prev[leagueId] || {}), [number]: points } }))
    store.write(gwKey(leagueId, number), points)
  }

  function createLeague() {
    if (!newLeagueName.trim()) return
    const id = uuidv4()
    const league: League = { id, name: newLeagueName.trim(), code: slug(), owner: userId, createdAt: Date.now(), members: [userId] }
    saveLeague(league)
    setActiveLeagueId(id)
    setNewLeagueName('')
  }
  function joinLeague() {
    const league = leagues.find(l => l.code.toUpperCase() === joinCode.trim().toUpperCase())
    if (!league) { alert('Fant ingen liga med denne koden.'); return }
    league.members = Array.from(new Set([...(league.members || []), userId]))
    saveLeague(league)
    setActiveLeagueId(league.id)
    setJoinCode('')
  }
  function createTeam() {
    if (!activeLeagueId || !myTeamName.trim()) return
    const arr = teamsMap[activeLeagueId] || []
    if (arr.some(t => t.owner === userId)) { alert('Du har allerede et lag i denne ligaen.'); return }
    const t: Team = { id: uuidv4(), name: myTeamName.trim(), owner: userId, players: [] }
    saveTeams(activeLeagueId, [...arr, t]); setMyTeamName('')
  }
  function addPlayer() {
    if (!activeLeagueId || !newPlayer.name.trim()) return
    const arr = playersMap[activeLeagueId] || []
    const p: Player = { id: uuidv4(), name: newPlayer.name.trim(), position: newPlayer.position, club: newPlayer.club, price: newPlayer.price }
    savePlayers(activeLeagueId, [...arr, p])
    setNewPlayer({ name: '', position: 'MID', club: '', price: 5.0 })
  }
  function draftToMyTeam() {
    if (!activeLeagueId || !draftPick) return
    const arr = teamsMap[activeLeagueId] || []
    const me = arr.find(t => t.owner === userId)
    if (!me) { alert('Lag ikke funnet. Opprett laget ditt først.'); return }
    if (me.players.includes(draftPick)) { alert('Spilleren er allerede på laget ditt.'); return }
    me.players = [...me.players, draftPick]
    saveTeams(activeLeagueId, arr.map(t => (t.id === me.id ? me : t)))
    setDraftPick('')
  }
  function removeFromMyTeam(pid: string) {
    if (!activeLeagueId) return
    const arr = teamsMap[activeLeagueId] || []
    const me = arr.find(t => t.owner === userId); if (!me) return
    me.players = me.players.filter(x => x !== pid)
    saveTeams(activeLeagueId, arr.map(t => (t.id === me.id ? me : t)))
  }
  function saveGWPoints() {
    if (!activeLeagueId) return
    const lines = playerPointsInput.split(/\n|\r/).map(l => l.trim()).filter(Boolean)
    const map: GameweekPoints = { ...(gameweeks[gwNumber] || {}) }
    for (const line of lines) {
      const m = line.match(/^([^,:]+)[:|,]\s*(-?\d+(?:\.\d+)?)$/)
      if (!m) continue
      const key = m[1].trim(); const val = Number(m[2])
      const byId = players.find(p => p.id === key); if (byId) { map[byId.id] = val; continue }
      const byName = players.find(p => p.name.toLowerCase() === key.toLowerCase()); if (byName) { map[byName.id] = val; continue }
    }
    saveGW(activeLeagueId, gwNumber, map); setPlayerPointsInput('')
  }

  const standings = useMemo(() => sortStandings(teams, gameweeks), [teams, gameweeks])
  const myTeam = useMemo(() => teams.find(t => t.owner === userId) || null, [teams, userId])

  return (
    <div className="w-full">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
        <div className="card mb-6">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <div className="title flex items-center gap-2"><Shield className="w-6 h-6"/> Privat Fantasy Liga</div>
              <p className="muted">Opprett privat liga, inviter venner, draft spillere og før poeng per gameweek.</p>
            </div>
            <div className="text-xs text-zinc-500">Bruker-ID: <span className="font-mono">{userId.slice(0,8)}</span></div>
          </div>
          <div className="grid md:grid-cols-2 gap-3 mt-4">
            <div>
              <label className="label">Opprett ny liga</label>
              <div className="flex gap-2 mt-1">
                <input className="input" placeholder="Ligatittel" value={newLeagueName} onChange={e=>setNewLeagueName(e.target.value)} />
                <button className="btn btn-primary" onClick={createLeague}><Plus className="w-4 h-4"/>Opprett</button>
              </div>
            </div>
            <div>
              <label className="label">Bli med med kode</label>
              <div className="flex gap-2 mt-1">
                <input className="input" placeholder="INVITE-KODE" value={joinCode} onChange={e=>setJoinCode(e.target.value)} />
                <button className="btn" onClick={joinLeague}>Bli med</button>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="card">
          <div className="font-semibold">Ligene dine</div>
          <p className="muted">Velg en aktiv liga for å administrere.</p>
          <div className="mt-3 space-y-2">
            {leagues.length === 0 && <div className="text-sm text-zinc-600">Ingen ligaer enda. Opprett en ny eller bli med.</div>}
            {leagues.map(l => (
              <div key={l.id} className={`p-3 rounded-xl border ${activeLeagueId===l.id ? 'border-black' : 'border-zinc-200'} flex items-center justify-between`}>
                <div>
                  <div className="font-medium">{l.name}</div>
                  <div className="text-xs text-zinc-600">Kode: <span className="font-mono">{l.code}</span></div>
                </div>
                <button className={`btn ${activeLeagueId===l.id ? 'btn-primary' : ''}`} onClick={()=>setActiveLeagueId(l.id)}>
                  {activeLeagueId===l.id ? 'Aktiv' : 'Velg'}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="card md:col-span-2">
          <div className="font-semibold">Ligakontroll</div>
          <p className="muted">{activeLeague ? activeLeague.name : 'Velg en liga for å komme i gang'}</p>

          {!activeLeague && <div className="mt-3 text-sm text-zinc-600">Når du har valgt/laget en liga, kan du legge til spillere, lage lag og føre poeng.</div>}

          {activeLeague && (
            <div className="mt-4 space-y-8">
              {/* TEAMS */}
              <section>
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label className="label">Nytt lag</label>
                    <input className="input mt-1" placeholder="Lagnavn" value={myTeamName} onChange={e=>setMyTeamName(e.target.value)} />
                  </div>
                  <button className="btn btn-primary" onClick={createTeam}><Plus className="w-4 h-4"/>Opprett</button>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 mt-4">
                  {teams.map(t => (
                    <div key={t.id} className="border rounded-2xl p-3">
                      <div className="font-medium text-lg">{t.name}</div>
                      <div className="text-xs text-zinc-600">Eier: <span className="font-mono">{t.owner.slice(0,8)}</span></div>
                      <div className="text-sm mt-2 mb-1">Spillere: {t.players.length}</div>
                      <ul className="text-sm space-y-1">
                        {t.players.map(pid => {
                          const p = players.find(x => x.id === pid)
                          if (!p) return null
                          return (
                            <li key={pid} className="flex items-center justify-between">
                              <span>{p.name} {p.position ? `(${p.position})` : ''}</span>
                              {t.owner === userId && (
                                <button className="text-zinc-500 hover:text-red-600" onClick={()=>removeFromMyTeam(pid)} title="Fjern">
                                  <Trash2 className="w-4 h-4"/>
                                </button>
                              )}
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  ))}
                </div>

                <div className="border-t pt-4 mt-4">
                  <label className="label">Draft spiller til laget ditt</label>
                  <div className="flex gap-2 mt-1">
                    <select className="input" value={draftPick} onChange={e=>setDraftPick(e.target.value)}>
                      <option value="" disabled>Velg spiller</option>
                      {players.map(p => <option key={p.id} value={p.id}>{p.name} {p.position ? `(${p.position})` : ''}</option>)}
                    </select>
                    <button className="btn" onClick={draftToMyTeam}><ChevronRight className="w-4 h-4"/>Draft</button>
                  </div>
                </div>
              </section>

              {/* PLAYERS */}
              <section>
                <div className="grid md:grid-cols-4 gap-2">
                  <div>
                    <label className="label">Navn</label>
                    <input className="input mt-1" value={newPlayer.name} onChange={e=>setNewPlayer({ ...newPlayer, name: e.target.value })} placeholder="Erling Haaland" />
                  </div>
                  <div>
                    <label className="label">Posisjon</label>
                    <select className="input mt-1" value={newPlayer.position} onChange={e=>setNewPlayer({ ...newPlayer, position: e.target.value })}>
                      <option value="GK">Keeper</option>
                      <option value="DEF">Forsvar</option>
                      <option value="MID">Midtbane</option>
                      <option value="FWD">Angrep</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Klubb</label>
                    <input className="input mt-1" value={newPlayer.club} onChange={e=>setNewPlayer({ ...newPlayer, club: e.target.value })} placeholder="Man City" />
                  </div>
                  <div>
                    <label className="label">Pris</label>
                    <input className="input mt-1" type="number" step="0.1" value={newPlayer.price} onChange={e=>setNewPlayer({ ...newPlayer, price: Number(e.target.value) })} />
                  </div>
                </div>
                <div className="mt-2">
                  <button className="btn btn-primary" onClick={addPlayer}><Plus className="w-4 h-4"/>Legg til spiller</button>
                </div>

                <div className="grid md:grid-cols-2 gap-4 mt-4">
                  <div className="border rounded-2xl p-3">
                    <div className="font-semibold">Spillerliste</div>
                    <p className="muted">Alle tilgjengelige spillere i ligaen.</p>
                    <ul className="divide-y mt-2">
                      {players.map(p => (
                        <li key={p.id} className="py-2 flex items-center justify-between">
                          <div>
                            <div className="font-medium">{p.name}</div>
                            <div className="text-xs text-zinc-600">{p.position || '-'} {p.club ? `• ${p.club}` : ''} {p.price ? `• ${p.price}m` : ''}</div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="border rounded-2xl p-3">
                    <div className="font-semibold">Del invitasjonskode</div>
                    <p className="muted">Gi vennene dine koden for å bli med.</p>
                    <div className="flex gap-2 items-center mt-2">
                      <input className="input" readOnly value={activeLeague?.code || ''} />
                      <button className="btn" onClick={()=>navigator.clipboard.writeText(activeLeague?.code || '')}><Copy className="w-4 h-4"/>Kopier</button>
                    </div>
                  </div>
                </div>
              </section>

              {/* POINTS */}
              <section>
                <div className="grid md:grid-cols-3 gap-4">
                  <div>
                    <label className="label">Gameweek</label>
                    <input className="input mt-1" type="number" min={1} max={38} value={gwNumber} onChange={e=>setGwNumber(Number(e.target.value))} />
                  </div>
                  <div className="md:col-span-2">
                    <label className="label">Poeng (én per linje)</label>
                    <textarea className="input mt-1 h-36" placeholder={`Eksempler:\n${players[0]?.id || 'PLAYER_ID'}, 6\n${players[1]?.name || 'Spillernavn'}: 10`} value={playerPointsInput} onChange={e=>setPlayerPointsInput(e.target.value)} />
                  </div>
                </div>
                <button className="btn btn-primary mt-2" onClick={saveGWPoints}><Save className="w-4 h-4"/>Lagre poeng</button>

                <div className="border rounded-2xl p-3 mt-4">
                  <div className="font-semibold">Poengoversikt – GW {gwNumber}</div>
                  <div className="overflow-x-auto mt-2">
                    <table className="w-full text-sm">
                      <thead><tr className="text-left border-b"><th className="py-2 pr-4">Spiller</th><th className="py-2">Poeng</th></tr></thead>
                      <tbody>
                        {Object.entries(gameweeks[gwNumber] || {}).map(([pid, pts]) => {
                          const p = players.find(x => x.id === pid)
                          return (<tr key={pid} className="border-b"><td className="py-2 pr-4">{p ? p.name : pid}</td><td className="py-2">{pts}</td></tr>)
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>

              {/* TABLE */}
              <section>
                <div className="border rounded-2xl p-3">
                  <div className="font-semibold">Tabell</div>
                  <p className="muted">Summerte poeng (alle gameweeks).</p>
                  <div className="overflow-x-auto mt-2">
                    <table className="w-full text-sm">
                      <thead><tr className="text-left border-b"><th className="py-2 pr-4">Plass</th><th className="py-2 pr-4">Lag</th><th className="py-2">Totalt</th></tr></thead>
                      <tbody>
                        {standings.map((row, idx) => (
                          <tr key={row.team.id} className="border-b">
                            <td className="py-2 pr-4">{idx + 1}</td>
                            <td className="py-2 pr-4">{row.team.name}</td>
                            <td className="py-2">{row.total}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
