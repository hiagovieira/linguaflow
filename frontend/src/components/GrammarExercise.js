export default function GrammarExercise({
  unit,
  unitExercises,
  answers,
  handleChange,
  checkAnswers,
  checked,
  normalize,
  score
}) {
  let count = 1;

  return (
    <div>
      <h3>Score: {score}%</h3>

      {unitExercises.groups.map((group, i) => (
        <div key={i} style={{ marginBottom: 25 }}>
          <h4>{group.title}</h4>

          {group.questions.map(q => {
            const key = `${unit.id}-${q.id}`;
            const value = answers[key] || "";
            const correct = normalize(value) === normalize(q.answer);

            return (
              <div key={q.id}>
                <p>{count++}. {q.prompt}</p>

                <input
                  value={value}
                  onChange={e => handleChange(q.id, e.target.value)}
                  style={{
                    border: checked
                      ? correct ? "2px solid green" : "2px solid red"
                      : "1px solid #ccc"
                  }}
                />

                {checked && <p>Answer: {q.answer}</p>}
              </div>
            );
          })}
        </div>
      ))}

      <button onClick={checkAnswers}>Check Answers</button>
    </div>
  );
}