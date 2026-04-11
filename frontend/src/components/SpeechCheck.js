import { useState } from "react"

function SpeechCheck({ expected }) {

  const [listening,setListening] = useState(false)
  const [result,setResult] = useState("")
  const [status,setStatus] = useState("")

  function startRecognition(){

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition

    if(!SpeechRecognition){
      alert("Speech recognition not supported in this browser")
      return
    }

    const recognition = new SpeechRecognition()

    recognition.lang = "en-US"
    recognition.interimResults = false

    setListening(true)
    setStatus("Listening...")

    recognition.start()

    recognition.onresult = (event)=>{

      const transcript = event.results[0][0].transcript.toLowerCase()

      setResult(transcript)

      if(transcript.includes(expected.toLowerCase())){
        setStatus("✅ Correct pronunciation")
      }else{
        setStatus("❌ Try again")
      }

    }

    recognition.onend = ()=>{

      setListening(false)

    }

  }

  return(

    <div style={{marginTop:20}}>

      <button
        onClick={startRecognition}
        disabled={listening}
        style={{
          padding:"10px 16px",
          fontSize:16,
          borderRadius:8,
          border:"none",
          background:"#6366f1",
          color:"white",
          cursor:"pointer"
        }}
      >
        🎤 Speak
      </button>

      {result && (
        <p style={{marginTop:10}}>
          You said: <b>{result}</b>
        </p>
      )}

      {status && (
        <p style={{marginTop:5}}>
          {status}
        </p>
      )}

    </div>

  )

}

export default SpeechCheck