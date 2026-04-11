import { useState } from "react"
import { motion } from "framer-motion"
import SpeechCheck from "./SpeechCheck"

function FlashCard({ card, onReview }) {

  const [flipped,setFlipped] = useState(false)

  function flip(){
    setFlipped(!flipped)
  }

  function speak(text){

    const utterance = new SpeechSynthesisUtterance(text)

    utterance.lang = "en-US"
    utterance.rate = 0.9

    speechSynthesis.cancel()
    speechSynthesis.speak(utterance)

  }

  return(

    <div style={{display:"flex",flexDirection:"column",alignItems:"center"}}>

      <div style={{perspective:1000}}>

        <motion.div

          animate={{rotateY: flipped ? 180 : 0}}

          transition={{duration:0.6}}

          style={{
            width:420,
            height:220,
            position:"relative",
            transformStyle:"preserve-3d",
            cursor:"pointer"
          }}

          onClick={flip}

        >

          {/* FRONT */}

          <div

            style={{
              position:"absolute",
              width:"100%",
              height:"100%",
              background:"#fff",
              borderRadius:15,
              boxShadow:"0 10px 30px rgba(0,0,0,0.2)",
              display:"flex",
              flexDirection:"column",
              alignItems:"center",
              justifyContent:"center",
              fontSize:28,
              backfaceVisibility:"hidden"
            }}

          >

            {card.front}

            <button
              onClick={(e)=>{
                e.stopPropagation()
                speak(card.front)
              }}
              style={{
                marginTop:15,
                fontSize:22,
                background:"none",
                border:"none",
                cursor:"pointer"
              }}
            >
              🔊
            </button>

          </div>


          {/* BACK */}

          <div

            style={{
              position:"absolute",
              width:"100%",
              height:"100%",
              background:"#fff",
              borderRadius:15,
              boxShadow:"0 10px 30px rgba(0,0,0,0.2)",
              display:"flex",
              flexDirection:"column",
              alignItems:"center",
              justifyContent:"center",
              fontSize:28,
              transform:"rotateY(180deg)",
              backfaceVisibility:"hidden"
            }}

          >

            {card.back}

            <button
              onClick={(e)=>{
                e.stopPropagation()
                speak(card.back)
              }}
              style={{
                marginTop:15,
                fontSize:22,
                background:"none",
                border:"none",
                cursor:"pointer"
              }}
            >
              🔊
            </button>

          </div>

        </motion.div>

      </div>


      {flipped && (

        <>

          <div style={{marginTop:25,display:"flex",gap:10}}>

            <button
              onClick={()=>onReview("again")}
              style={{
                padding:"10px 18px",
                background:"#ef4444",
                color:"white",
                border:"none",
                borderRadius:8
              }}
            >
              Again
            </button>

            <button
              onClick={()=>onReview("good")}
              style={{
                padding:"10px 18px",
                background:"#22c55e",
                color:"white",
                border:"none",
                borderRadius:8
              }}
            >
              Good
            </button>

            <button
              onClick={()=>onReview("easy")}
              style={{
                padding:"10px 18px",
                background:"#3b82f6",
                color:"white",
                border:"none",
                borderRadius:8
              }}
            >
              Easy
            </button>

          </div>

          {/* SPEECH RECOGNITION */}

          <SpeechCheck expected={card.front} />

        </>

      )}

    </div>

  )

}

export default FlashCard