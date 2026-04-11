import { Link } from "react-router-dom"

function Navbar(){

  return(

    <div style={{
      background:"#fff",
      borderBottom:"1px solid #ddd",
      padding:"15px 40px",
      display:"flex",
      justifyContent:"space-between",
      alignItems:"center"
    }}>

      <h2>LinguaFlow</h2>

      <div style={{display:"flex",gap:20}}>

        <Link to="/">Home</Link>
        <Link to="/study">Study</Link>
        <Link to="/decks">Decks</Link>
        <Link to="/create">Create</Link>
        <Link to="/ai">AI</Link>
        <Link to="/dashboard">Dashboard</Link>

      </div>

    </div>

  )

}

export default Navbar