const difficultyLevels = ["基础", "巩固"] as const;

export function questionDifficultyDistribution(questions: readonly { level: typeof difficultyLevels[number] }[]) {
  return difficultyLevels.map((level) => {
    const count = questions.filter((question) => question.level === level).length;
    return { level, count, percentage: questions.length ? count / questions.length * 100 : 0 };
  });
}
