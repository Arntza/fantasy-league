import FantasyLeagueWidget from './components/FantasyLeagueWidget'

export default function App() {
  // Hvis du ønsker Firebase-synk, fyll inn konfig og send som prop:
  // const FIREBASE = { apiKey:'', authDomain:'', projectId:'', storageBucket:'', messagingSenderId:'', appId:'' }
  return (
    <main className="min-h-screen p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        <FantasyLeagueWidget />
      </div>
    </main>
  )
}
