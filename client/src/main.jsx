import Balance from "./Balance";
import { createContext, useContext, useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Link,
  useNavigate,
  useParams,
  useLocation,
} from "react-router-dom";
import axios from "axios";
import toast, { Toaster } from "react-hot-toast";
import {
  Plus,
  LogOut,
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Users,
  Receipt,
  Eye,
  EyeOff,
  X,
  ArrowRight,
  CheckCircle2,
  Compass,
  Layers,
  Landmark,
} from "lucide-react";
import { parseMoney, money, decimal } from "./money";
import "./style.css";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:5000",
  timeout: 15000,
});
api.interceptors.request.use((config) => {
  const session = JSON.parse(sessionStorage.getItem("auth") || "null");
  if (session) config.headers.Authorization = "Bearer " + session.token;
  return config;
});
const Auth = createContext(null);
const date = (v) =>
  new Date(v).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
const error = (e) =>
  e.response?.data?.message ||
  "Could not reach SplitMate. Check your connection.";
function Brand() {
  return (
    <strong className="brand">
      <span>
        <Layers size={22} />
      </span>
      SplitMate
    </strong>
  );
}
function Avatar({ name }) {
  return (
    <span
      aria-hidden="true"
      className={"avatar tone" + (name.charCodeAt(0) % 3)}
      title={name}
    >
      {name[0]}
    </span>
  );
}
function Faces({ members }) {
  return (
    <div className="flex">
      {members.map((m) => (
        <Avatar key={m.id} name={m.name} />
      ))}
    </div>
  );
}
function App() {
  const [auth, set] = useState(() =>
    JSON.parse(sessionStorage.getItem("auth") || "null"),
  );
  const nav = useNavigate(),
    location = useLocation();
  function change(a) {
    if (a) sessionStorage.setItem("auth", JSON.stringify(a));
    else sessionStorage.removeItem("auth");
    set(a);
  }
  useEffect(() => {
    const response = api.interceptors.response.use(
      (r) => r,
      (e) => {
        if (
          auth &&
          e.response?.status === 401 &&
          e.config.headers.Authorization === "Bearer " + auth.token
        ) {
          change(null);
          toast.error("Session expired. Sign in again.");
        }
        return Promise.reject(e);
      },
    );
    return () => {
      api.interceptors.response.eject(response);
    };
  }, [auth]);
  return (
    <Auth.Provider value={{ user: auth?.user, change }}>
      <Toaster />
      {auth ? (
        <>
          <header>
            <nav>
              <Link to="/groups">
                <Brand />
              </Link>
              <div className="row">
                <Avatar name={auth.user.name} />
                <span className="hidden sm:inline">{auth.user.name}</span>
                <button
                  className="ghost"
                  onClick={() => {
                    change(null);
                    nav("/login");
                  }}
                  aria-label="Log out"
                >
                  <LogOut size={18} />
                </button>
              </div>
            </nav>
          </header>
          <main>
            <Routes>
              <Route path="/groups" element={<Board />} />
              <Route
                path="/groups/:id"
                element={<Board key={location.pathname} />}
              />
              <Route path="*" element={<Navigate to="/groups" replace />} />
            </Routes>
          </main>
        </>
      ) : (
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      )}
    </Auth.Provider>
  );
}
function Login() {
  const { change } = useContext(Auth);
  const [email, setEmail] = useState(""),
    [show, toggle] = useState(false),
    [busy, wait] = useState(false),
    [message, warn] = useState("");
  async function submit(e) {
    e.preventDefault();
    const password = e.currentTarget.elements.password.value;
    wait(true);
    warn("");
    try {
      change((await api.post("/login", { email, password })).data);
      toast.success("Signed in");
    } catch (err) {
      warn(error(err));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="login">
      <aside>
        <Brand />
        <div>
          <small>SHARED EXPENSES</small>
          <h1>
            One trip.
            <br />
            One clear tab.
          </h1>
          <p>Track group spending, split each bill and see who to pay.</p>
        </div>
        <img src="/trip.svg" alt="" />
      </aside>
      <article>
        <form onSubmit={submit}>
          <div className="lg:hidden">
            <Brand />
          </div>
          <h1>Welcome back</h1>
          <p>Sign in to manage your shared expenses.</p>
          <fieldset disabled={busy}>
            <label>
              Email
              <input
                type="email"
                required
                autoComplete="username"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label>
              Password
              <div className="relative">
                <input
                  name="password"
                  type={show ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  className="eye"
                  aria-label={show ? "Hide password" : "Show password"}
                  onClick={() => toggle(!show)}
                >
                  {show ? <EyeOff /> : <Eye />}
                </button>
              </div>
            </label>
            {message && (
              <p role="alert" className="red">
                {message}
              </p>
            )}
            <button className="w-full">
              {busy ? "Signing in…" : "Sign in"}
              <ArrowRight size={18} />
            </button>
            <div className="demo">Choose a demo account</div>
            <div className="choices">
              {["Rishabh", "Muskan", "Aditya"].map((n) => (
                <button
                  type="button"
                  className="outlineBtn"
                  key={n}
                  onClick={() => setEmail(n.toLowerCase() + "@example.com")}
                >
                  <Avatar name={n} />
                  {n}
                </button>
              ))}
            </div>
            <p className="text-xs">
              Use the demo password configured during setup.
            </p>
          </fieldset>
        </form>
      </article>
    </div>
  );
}

function Metrics({ items }) {
  return (
    <div className="metrics">
      {items.map(([title, n, Icon, color]) => (
        <div className="card" key={title}>
          <div className="row">
            <Icon size={18} />
            {title}
          </div>
          <b className={color}>
            {n < 0 ? "−" : ""}
            {money(n)}
          </b>
        </div>
      ))}
    </div>
  );
}
function Board() {
  const { id } = useParams(),
    { user } = useContext(Auth);
  const [data, set] = useState(null),
    [modal, open] = useState(null),
    [failure, fail] = useState(""),
    [version, reload] = useState(0);
  const refresh = () => {
    set(null);
    fail("");
    reload((v) => v + 1);
  };
  useEffect(() => {
    const controller = new AbortController();
    api
      .get(id ? "/groups/" + id : "/groups", { signal: controller.signal })
      .then((r) => set(r.data))
      .catch((e) => {
        if (!axios.isCancel(e)) fail(error(e));
      });
    return () => controller.abort();
  }, [id, version]);
  if (failure)
    return (
      <section className="card">
        <p role="alert">{failure}</p>
        <div className="row">
          <button onClick={refresh}>Try again</button>
          <Link to="/groups">My groups</Link>
        </div>
      </section>
    );
  if (!data)
    return (
      <div role="status" className="animate-pulse">
        <p>Loading…</p>
        <div className="card h-36" />
        <div className="card h-64 mt-5" />
      </div>
    );
  return (
    <>
      {id ? (
        <Detail group={data} open={open} user={user} />
      ) : (
        <Dashboard groups={data} open={open} user={user} />
      )}
      {modal && (
        <Editor
          mode={modal}
          group={id ? data : null}
          close={() => open(null)}
          refresh={refresh}
        />
      )}
    </>
  );
}
function Dashboard({ groups, open, user }) {
  const owed = groups.reduce((v, g) => v + Math.max(g.balance, 0), 0),
    due = groups.reduce((v, g) => v + Math.max(-g.balance, 0), 0);
  return (
    <>
      <div className="heading">
        <div>
          <h1>Hi, {user.name}</h1>
          <p>Here’s where you stand across your groups.</p>
        </div>
        <button onClick={() => open("Create group")}>
          <Plus />
          Create group
        </button>
      </div>
      <Metrics
        items={[
          ["You owe", due, ArrowUpRight, "red"],
          ["You get back", owed, ArrowDownLeft, "green"],
          ["Net balance", owed - due, Wallet, ""],
        ]}
      />
      <h2>
        My groups <span className="count">{groups.length}</span>
      </h2>
      {groups.length ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => (
            <Link className="card groupCard" to={"/groups/" + g.id} key={g.id}>
              <div className="between">
                <Compass className="green" />
                <Faces members={g.members} />
              </div>
              <h3>{g.name}</h3>
              <p>
                {g.members.length} members · {money(g.total)} spent
              </p>
              <div className="between line">
                <Balance mine n={g.balance} />
                <ArrowRight size={18} />
              </div>
              <p className="text-xs">Updated {date(g.updatedAt)}</p>
            </Link>
          ))}
        </div>
      ) : (
        <section className="card empty">
          <img width="230" src="/trip.svg" alt="" />
          <h3>Start your first group</h3>
          <p>Add friends to share a trip, a home or a meal.</p>
          <button onClick={() => open("Create group")}>
            <Plus />
            Create your first group
          </button>
        </section>
      )}
    </>
  );
}
function Detail({ group: g, user, open }) {
  const me = g.balances.find((b) => b.id === user.id);
  const name = (id) => g.members.find((m) => m.id === id).name;
  return (
    <>
      <Link className="row green mb-6" to="/groups">
        <ArrowLeft size={16} />
        My groups
      </Link>
      <div className="heading">
        <div>
          <h1>{g.name}</h1>
          <div className="row mt-3">
            <Faces members={g.members} />
            {g.members.length} members
          </div>
        </div>
        <div className="row flex-wrap">
          <button
            className="outlineBtn"
            disabled={!g.suggestions.length}
            onClick={() => open(g.suggestions[0])}
          >
            Settle up
          </button>
          <button onClick={() => open("Add expense")}>
            <Plus />
            Add expense
          </button>
        </div>
      </div>
      <Metrics
        items={[
          ["Group spending", g.total, Wallet],
          ["You paid", me.paid, Receipt],
          ["Your share", me.share, Users],
          [
            "Your balance",
            me.balance,
            Landmark,
            me.balance < 0 ? "red" : "green",
          ],
        ]}
      />
      <div className="columns">
        <div>
          <section className="card">
            <h2>
              Expenses <span className="count">{g.expenses.length}</span>
            </h2>
            {!g.expenses.length && (
              <p>No expenses yet. Add a bill to split it equally.</p>
            )}
            {g.expenses.map((e) => (
              <details key={e._id}>
                <summary>
                  <span className="between">
                    <b>{e.description}</b>
                    <b>{money(e.amount)}</b>
                  </span>
                  <p>
                    Paid by {name(e.paidBy)} · {date(e.createdAt)}
                  </p>
                  <small>Split between {e.splits.length} members</small>
                </summary>
                {e.splits.map((s) => (
                  <div className="between py-1" key={s.userId}>
                    {name(s.userId)}
                    <span>{money(s.amount)}</span>
                  </div>
                ))}
              </details>
            ))}
          </section>
          <section className="card">
            <h2>Settlement history</h2>
            {!g.settlements.length && <p>No payments recorded yet.</p>}
            {g.settlements.map((s) => (
              <div className="line" key={s._id}>
                <div className="between">
                  <b>
                    {name(s.from)} → {name(s.to)}
                  </b>
                  {money(s.amount)}
                </div>
                <p>{date(s.createdAt)}</p>
              </div>
            ))}
          </section>
        </div>
        <div>
          <section className="card">
            <h2>Member balances</h2>
            {g.balances.map((b) => (
              <div className="between line" key={b.id}>
                <div className="row">
                  <Avatar name={b.name} />
                  {b.name}
                </div>
                <Balance n={b.balance} />
              </div>
            ))}
          </section>
          <section className="card">
            <h2>Suggested payments</h2>
            {!g.suggestions.length && (
              <p className="row green">
                <CheckCircle2 />
                All settled
              </p>
            )}
            {g.suggestions.map((s) => (
              <div className="between line" key={s.from + s.to}>
                <div>
                  {name(s.from)} pays {name(s.to)}
                  <br />
                  <b>{money(s.amount)}</b>
                </div>
                <button className="outlineBtn" onClick={() => open(s)}>
                  Settle up
                </button>
              </div>
            ))}
          </section>
        </div>
      </div>
    </>
  );
}
function Editor({ mode, group, close, refresh }) {
  const { user } = useContext(Auth),
    nav = useNavigate(),
    ref = useRef();
  const [count, select] = useState(1);
  const settle = typeof mode === "object";
  const [members, setMembers] = useState(group?.members || []),
    [busy, wait] = useState(false),
    [message, warn] = useState("");
  const [amount, setAmount] = useState(settle ? decimal(mode.amount) : ""),
    [from, sender] = useState(mode.from),
    [to, receiver] = useState(mode.to);
  const value = parseMoney(amount);
  const max = settle
    ? Math.min(
        -group.balances.find((b) => b.id === from).balance,
        group.balances.find((b) => b.id === to).balance,
      )
    : 10000000;
  useEffect(() => {
    ref.current.showModal();
    if (!group)
      api
        .get("/users")
        .then((r) => setMembers(r.data))
        .catch((e) => warn(error(e)));
  }, [group]);
  async function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = form.get("text")?.trim();
    if (!settle && !text) return warn("Enter a name or description.");
    if (group && (!value || value < (settle ? 1 : 100) || value > max))
      return warn(
        settle
          ? "Enter a positive payment within the outstanding amount."
          : "Enter ₹1 to ₹1,00,000 with at most two decimal places.",
      );
    const memberIds = form.getAll("members");
    if (!group && !memberIds.length)
      return warn("Select at least one additional member.");
    const body = !group
      ? { name: text, memberIds }
      : settle
        ? { from, to, amount: value }
        : { description: text, amount: value, paidBy: form.get("payer") };
    wait(true);
    warn("");
    try {
      const r = await api.post(
        group
          ? "/groups/" + group.id + (settle ? "/settlements" : "/expenses")
          : "/groups",
        body,
      );
      toast.success(
        !group
          ? "Group created"
          : settle
            ? "Settlement recorded"
            : "Expense added",
      );
      close();
      if (group) refresh();
      else nav("/groups/" + r.data.id);
    } catch (err) {
      warn(error(err));
      wait(false);
    }
  }

  const options = (list) =>
    list.map((m) => (
      <option key={m.id} value={m.id}>
        {m.name}
      </option>
    ));
  return (
    <dialog
      ref={ref}
      aria-labelledby="title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <div className="between">
            <h2 id="title">{settle ? "Settle up" : mode}</h2>
            <button
              type="button"
              className="ghost"
              aria-label="Close"
              onClick={close}
            >
              <X />
            </button>
          </div>
          {!settle && (
            <label>
              {group ? "Description" : "Group name"}
              <input
                required
                name="text"
                placeholder={group ? "Dinner" : "Goa Trip"}
                maxLength={group ? 120 : 60}
              />
            </label>
          )}
          {!group ? (
            <>
              <b>Members ({count} selected)</b>
              {!members.length && !message && <p>Loading users…</p>}
              {members.map((m) => (
                <label className="row person" key={m.id}>
                  <input
                    type="checkbox"
                    name="members"
                    value={m.id}
                    defaultChecked={m.id === user.id}
                    disabled={m.id === user.id}
                    onChange={(e) =>
                      select(count + (e.target.checked ? 1 : -1))
                    }
                  />
                  <Avatar name={m.name} />
                  {m.name}
                  {m.id === user.id ? " (you)" : ""}
                </label>
              ))}
            </>
          ) : (
            <>
              {settle ? (
                <>
                  <label>
                    From
                    <select
                      value={from}
                      onChange={(e) => sender(e.target.value)}
                    >
                      {options(group.balances.filter((b) => b.balance < 0))}
                    </select>
                  </label>
                  <label>
                    To
                    <select
                      value={to}
                      onChange={(e) => receiver(e.target.value)}
                    >
                      {options(group.balances.filter((b) => b.balance > 0))}
                    </select>
                  </label>
                  <p>
                    Outstanding up to {money(max)}. Record only money already
                    paid outside SplitMate.
                  </p>
                </>
              ) : (
                <label>
                  Paid by
                  <select name="payer" defaultValue={user.id}>
                    {options(members)}
                  </select>
                </label>
              )}
              <label>
                Amount (₹)
                <input
                  inputMode="decimal"
                  required
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </label>
              {!settle && value >= 100 && value <= max && (
                <div className="preview">
                  <b>Equal split</b>
                  {members.map((m, i) => (
                    <div className="between" key={m.id}>
                      {m.name}
                      <span>
                        {money(
                          Math.floor(value / members.length) +
                            Number(i < value % members.length),
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
          {message && (
            <p className="red" role="alert">
              {message}
            </p>
          )}
          <div className="row justify-end mt-4">
            <button type="button" className="outlineBtn" onClick={close}>
              Cancel
            </button>
            <button disabled={!members.length}>
              {busy
                ? "Saving…"
                : settle
                  ? "Confirm payment"
                  : group
                    ? "Save expense"
                    : "Create group"}
            </button>
          </div>
        </fieldset>
      </form>
    </dialog>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
