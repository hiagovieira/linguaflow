import { useNavigate } from "react-router-dom"
import { motion } from "framer-motion"

function Menu(){

  const navigate = useNavigate()

  return(

    <div style={{
      padding:60,
      textAlign:"center"
    }}>

      <h1 style={{
        fontSize:50,
        marginBottom:10
      }}>
        LinguaFlow
      </h1>

      <p style={{
        color:"#666",
        marginBottom:60
      }}>
        AI Powered Language Learning
      </p>


      <div style={{
        display:"grid",
        gridTemplateColumns:"repeat(3,220px)",
        justifyContent:"center",
        gap:30
      }}>


        <Feature
          title="Study"
          click={()=>navigate("/study")}
        />

        <Feature
          title="Decks"
          click={()=>navigate("/decks")}
        />

        <Feature
          title="Create Card"
          click={()=>navigate("/create")}
        />

        <Feature
          title="AI Generator"
          click={()=>navigate("/ai")}
        />

        <Feature
          title="Dashboard"
          click={()=>navigate("/dashboard")}
        />


      </div>

    </div>

  )

}


function Feature({title,click}){

  return(

    <motion.div
      whileHover={{scale:1.08}}
      whileTap={{scale:0.95}}

      onClick={click}

      style={{
        background:"white",
        padding:40,
        borderRadius:15,
        cursor:"pointer",
        boxShadow:"0 10px 20px rgba(0,0,0,0.08)"
      }}
    >

      <h3>{title}</h3>

    </motion.div>

  )

}

export default Menu