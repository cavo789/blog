---
slug: zap-api-security-scan
title: "ZAP: Attack Your Own API Before Someone Else Does"
authors: [christophe, claude]
image: /img/v2/api.webp
series: Building and testing REST APIs
mainTag: security
tags: [api, docker, python, security]
date: 2026-12-28
description: "Run ZAP from Docker against your own FastAPI containers: find an SQL injection and a path traversal, fix them, scan again, and learn which flaw ZAP cannot see."
ai_assisted: true
draft: true
---

<!-- cspell:ignore zaproxy,openapi,Checkmarx,pentest -->

![ZAP: Attack Your Own API Before Someone Else Does](/img/v2/api.webp)

<TLDR>
Unit tests check that your API does what you want; they rarely check what it does when somebody sends hostile input. ZAP is a free security scanner that reads the OpenAPI file of your API, attacks every route it describes and writes an HTML report. This article runs it from Docker against a small FastAPI application with three deliberate flaws, fixes them and scans again. It also covers what a default scan skips, and the one flaw that needs a test of your own.
</TLDR>

My API works. The tests are green, the documentation is generated, the containers start on the first try. But all those tests were written by me, and I am far too polite with my own code: I send a book title where a book title is expected. An attacker will not.

By the end of this article, you will be able to launch real attacks against your own containers with one `docker run`, and read what got through.

<!-- truncate -->

## One Command, One SQL Injection

Here is ZAP attacking a small bookshop API running in Docker on my machine. The scan takes less than thirty seconds:

<Terminal source="./files/terminal_first_scan.txt" wrap={true} />

ZAP sent a single quote as a book title and the server crashed with an error 500, a classic sign that the quote reached the database. Is it really exploitable? Let's ask for one book, then ask a little less politely:

<Terminal source="./files/terminal_attack.txt" wrap={true} />

The second request returns the whole table. Here it is a list of books; imagine a table of customers.

## Why It Works

- **Your API describes itself.** FastAPI publishes an `openapi.json` file listing every route and parameter, so ZAP knows where to knock without any configuration.
- **ZAP attacks from the outside.** It sends real HTTP requests and looks at the answers, so the language behind the API does not matter: PHP, Node or Python, same command.
- **Everything stays on your machine.** The scanner is a container that joins the Docker network of your project and talks to its neighbor.

<AlertBox variant="info" title="ZAP, OWASP ZAP: same tool?">
Yes. ZAP was an OWASP project until 2023 and many articles still call it OWASP ZAP. OWASP itself is a foundation, not a program that you can run: it also publishes the [API Security Top 10](https://owasp.org/API-Security/), a list of the most common API risks.
</AlertBox>

## Try It on a Vulnerable API

*Want to scan your own project right away? [Jump to the adaptation](#scan-your-own-project) — this chapter builds a throwaway target.*

These files create a bookshop API with three flaws, along with its corrected version. All you need is Docker:

<ProjectSetup folderName="/tmp/bookshop">
  <Guideline>
    Now, run 'docker compose up --detach --build' to start the API.
  </Guideline>
  <Snippet filename="compose.yaml" source="./files/compose.yaml" defaultOpen={false} />
  <Snippet filename="Dockerfile" source="./files/Dockerfile" defaultOpen={false} />
  <Snippet filename="main.py" source="./files/main.py" defaultOpen={false} />
  <Snippet filename="main_fixed.py" source="./files/main_fixed.py" defaultOpen={false} />
  <Snippet filename="invoices.hurl" source="./files/invoices.hurl" defaultOpen={false} />
  <Snippet filename="zap/zap.conf" source="./files/zap.conf" defaultOpen={false} />
</ProjectSetup>

Start the API, and let the ZAP container write its report in the `zap` folder:

<Terminal source="./files/terminal_start.txt" />

You can now run the scan shown at the top of this article. Two details of that command matter:

- `--network bookshop_default` puts ZAP on the network that Docker Compose created for the project.
- `http://api:8000` uses the **service name** and the port **inside** the container. `localhost` would not work: inside the ZAP container, it means ZAP itself.

## Run the Full Set of Attacks

The first scan ended with `PASS: 117`, and one of those lines is `PASS: Path Traversal`. Yet our API has exactly that flaw. By default, the API scan only launches a small selection of attacks, and **a rule that did not run is also displayed as PASS**.

Give it a configuration file, even a short one, and ZAP enables all its active rules. Ours also says that two of them must be treated as failures, not just warnings. The columns are separated by tabs:

<Snippet filename="zap/zap.conf" source="./files/zap.conf" defaultOpen={true} />

This time, we also send a token, so that ZAP can get past the login of the protected routes. Without one, all it sees there is a 401:

<Terminal source="./files/terminal_full_scan.txt" wrap={true} />

Two minutes instead of thirty seconds, and a second serious flaw: anyone can read `/etc/passwd` through the route that is supposed to return book covers. Open `zap/report.html` to get the summary:

![Summary of the ZAP report: two high alerts, three low alerts and two informational ones](./images/report_summary.webp)

Further down, each alert explains the attack, the exact URL to replay, the parameter, and the evidence. `root:x:0:0` is the first line of the password file, so there is nothing to argue about:

![Detail of the Path Traversal alert, with the attacked URL, the parameter and the evidence found](./images/report_path_traversal.webp)

## Fix, Then Scan Again

For the SQL injection, stop building the query with an f-string. With a placeholder, the value travels separately and can never become SQL:

```python title="main.py"
query = "SELECT title, author FROM books WHERE title = ?"
return [{"title": t, "author": a} for t, a in db.execute(query, (title,))]
```

For the path traversal, resolve the final path first, then refuse anything outside the expected folder:

```python title="main.py"
covers = Path("covers").resolve()
path = (covers / file).resolve()
if not path.is_relative_to(covers) or not path.is_file():
    raise HTTPException(status_code=404, detail="No such cover")
```

Both fixes are in `main_fixed.py`. Put it in place, rebuild and scan again:

<Terminal source="./files/terminal_fixed_scan.txt" wrap={true} />

No more failures. The three remaining warnings are less urgent: two missing HTTP headers, and a file name containing a null byte that still triggers an error 500.

## The Flaw ZAP Does Not See

The original API had a third flaw. Alice is logged in, and she asks for invoice number 2, which belongs to Bob:

<Terminal source="./files/terminal_invoice.txt" wrap={true} />

ZAP had Alice's token and reported nothing. A valid token, a valid number, a clean answer: technically, everything is fine. Only you know that this invoice is not hers. This is called *Broken Object Level Authorization*, and it is **number one** in the OWASP API Security Top 10.

The answer is a test with two accounts. <Link to="/blog/hurl">Hurl</Link> makes it readable by anyone:

<Snippet filename="invoices.hurl" source="./files/invoices.hurl" defaultOpen={true} />

Against the vulnerable version, the test fails, as it should:

<Terminal source="./files/terminal_hurl.txt" wrap={true} />

With `main_fixed.py`, which compares the owner of the invoice with the current user, both requests pass. Write one such test for every route that returns somebody's data.

## Scan Your Own Project

<AlertBox variant="danger" title="These are real attacks">
ZAP calls every route in your OpenAPI file, including those that create, change or delete data. Scan a local copy with a disposable database, never production, and only applications that you own or have written permission to test.
</AlertBox>

Take the same command and change three things:

| In this article | In your project |
| --- | --- |
| `bookshop_default` | The network of your containers, listed by `docker network ls` |
| `http://api:8000/openapi.json` | Your service name, its internal port and the path of the OpenAPI file |
| `Bearer alice-token` | A valid token for a test account |

No OpenAPI file? `zap-api-scan.py` also accepts SOAP and GraphQL, with `-f soap` or `-f graphql`.

The exit code makes the scan usable in a script or a CI job: `1` when a rule marked `FAIL` matches, `2` when there are only warnings, `0` when all is well. Add `-I` so that warnings alone no longer stop the pipeline.

When you are done with the demo, `docker compose down` removes the bookshop.

## Conclusion

At the beginning of this article, I said that I was too polite with my own code. ZAP is not, and that is its whole value: it found an SQL injection in thirty seconds and a readable password file in two minutes, with proof in both cases. Keep the two lessons that go with it: a PASS only counts if the rule really ran, and no scanner knows who owns an invoice. If you have built an API while following <Link to="/blog/python-fastapi">my FastAPI introduction</Link>, you already have a target, so start a local copy and attack it tonight. Then, since a safe API should also be a well-designed one, <Link to="/blog/php-api-tips">have a look at my tips for writing good APIs</Link>.
