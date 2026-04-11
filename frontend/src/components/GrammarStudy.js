export default function GrammarStudy({ unit, pages }) {
  return (
    <div>
      <p>Page: {pages.explanationPage}</p>

      <img
        src={unit.image}
        alt="study"
        style={{ width: "100%", borderRadius: 12 }}
      />
    </div>
  );
}