import { Analytics } from '@vercel/analytics/react'
import './App.css'

function App() {
  return (
    <>
      <div>
        <h1>Craftifue</h1>
        <p>Handmade eCommerce Store</p>
        <p className="read-the-docs">
          Welcome to Craftifue - Your destination for handmade crafts
        </p>
      </div>
      <Analytics />
    </>
  )
}

export default App
