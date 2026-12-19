import { money } from "./money";
export default function Balance({ n, mine = false }) {
  return (
    <strong className={n > 0 ? "green" : n < 0 ? "red" : "muted"}>
      {n === 0
        ? "Settled"
        : (mine
            ? n > 0
              ? "You get back "
              : "You owe "
            : n > 0
              ? "Gets back "
              : "Owes ") + money(n)}
    </strong>
  );
}
