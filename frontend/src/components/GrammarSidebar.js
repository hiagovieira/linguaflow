export default function GrammarSidebar({
  units,
  selectedUnitId,
  setSelectedUnitId,
  progress
}) {
  return (
    <div>
      {units.map(unit => {
        const completed = progress.completedUnits.includes(unit.id);

        return (
          <button
            key={unit.id}
            onClick={() => setSelectedUnitId(unit.id)}
            style={{
              display: "block",
              width: "100%",
              marginBottom: 10,
              padding: 10,
              background: unit.id === selectedUnitId ? "#ddd" : "#f5f5f5"
            }}
          >
            {unit.subtitle} - {unit.title} {completed && "✅"}
          </button>
        );
      })}
    </div>
  );
}