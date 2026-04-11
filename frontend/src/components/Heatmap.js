function Heatmap({ activity = [] }) {

  return (

    <div style={{
      display: "grid",
      gridTemplateColumns: "repeat(7,22px)",
      gap: 6,
      marginTop: 20
    }}>

      {(activity || []).map((day, i) => {

        let color = "#eee"

        if (day.count >= 3) color = "#166534"
        else if (day.count === 2) color = "#22c55e"
        else if (day.count === 1) color = "#86efac"

        return (

          <div
            key={i}
            title={day.date}
            style={{
              width: 22,
              height: 22,
              background: color,
              borderRadius: 4
            }}
          />

        )

      })}

    </div>

  )

}

export default Heatmap