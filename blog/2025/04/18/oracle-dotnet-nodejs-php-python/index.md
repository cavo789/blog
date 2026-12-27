---
slug: oracle-dotnet-nodejs-php-python
title: Accessing an Oracle database using .Net, NodeJS, PHP and Python
date: 2025-04-18
description: Step-by-step guide to accessing an Oracle database container with .Net, Node.js, PHP, and Python. Includes Dockerfile and full code samples for each language. (154 characters)
authors: [christophe]
image: /img/v2/oracle.webp
series: Running Oracle Database Server as a Docker container
mainTag: oracle
tags:
  - docker
  - oracle
language: en
review_date: 2026-07-30
blueskyRecordKey: 3lvnjmthgj22v
updates:
  - date: 2026-12-27
    note: "Updated .NET 8 to 10 and Node.js 20 to 24, removed the unneeded Oracle client from the .NET image and repaired the PHP image, which could no longer be built."
---
![Accessing an Oracle database using .Net, NodeJS, PHP and Python](/img/v2/oracle.webp)

<TLDR>
This step-by-step guide demonstrates how to connect to an Oracle database from .Net, Node.js, PHP, and Python. For each language, you'll find a complete, ready-to-use example that includes the `Dockerfile` for building a container with all necessary dependencies, and a sample script to query the database. This article provides a quickstart template for anyone needing to integrate an Oracle database into their application, regardless of the programming language.
</TLDR>

In a previous article (<Link to="/blog/docker-oracle-database-server">Running Oracle Database Server as a Docker container</Link>), we've created a Docker container called `oracle-db` where a Human Resources database is running.

This time, let's play with .Net, NodeJS, PHP and Python to access to it and display records.

For each language, we'll build a Docker image with all the required stuff like Oracle Instant Client then we'll create a small script to connect to the `employees` table and display records.

The idea is then to provide a very quick skeleton for starting a project in those languages and if you need to directly connect to an Oracle database.

*If you'd rather not write a connector at all, <Link to="/blog/docker-oracle-ords">Transform an Oracle DB as OpenData using Oracle REST Data Services</Link> exposes the same tables as a REST API that any language can consume with a plain HTTP call.*

<!-- truncate -->

Here's the result, whichever language you pick below: a small Docker container that connects and prints the employees table.

![Using .Net to access the list of employees](./images/using_dotnet.webp)

In the <Link to="/blog/docker-oracle-database-server">Running Oracle Database Server as a Docker container</Link> article, we've created a Docker container called `oracle-db` where a Human Resources database is running.

Please read that article and follow steps so, before continuing here, you've a running Docker container as described below.

## Some prerequisites

<StepsCard
  title="Before you begin make sure..."
  variant="prerequisites"
  steps={[
    "You've a running Docker container called `oracle-db`,",
    "The container is thus running on your `localhost`,",
    "The port number to access your database is `1521`,",
    "The credentials to use is `SYS` (or `SYSTEM`) and `admin` for the password,",
    "The container contains a database called `ORCLPDB1` (also called service name) which is the Human Resources sample of Oracle (refer to the mentioned article) and",
    "Our database `oracle-db` is running on a network called `oracle`.",
  ]}
/>

## The code samples were largely created using AI

Because it's fast to do and also because I don't know .Net and very little NodeJS, I've used Google Gemini for building my samples below. Sometimes, like for .Net, it was almost ready-to-use. Sometimes for PHP, it was more difficult and it took a lot of fiddling on my part to find the right configuration.

Nevertheless the objective of this article was to provide the minimum set of files in order to connect to an Oracle DB, run a SELECT query and display results; not to have a best-in-class codebase.

## Access our Oracle DB container using .Net

First language by alphabetical order; let's play with a .Net container.

We need a `Dockerfile` and, for the DotNet part, two files: `OracleConnector/OracleConnector.csproj` and `OracleConnector/main.cs`.

<ProjectSetup folderName="/tmp/oracle/dotnet">
  <Guideline>
    Now, please run 'docker build -t oracle-dotnet . && docker run --rm -it --network oracle oracle-dotnet'.
  </Guideline>
  <Snippet filename="Dockerfile" source="./files/Dockerfile" />
  <Snippet filename="OracleConnector/OracleConnector.csproj" source="./files/OracleConnector.csproj" />
  <Snippet filename="OracleConnector/main.cs" source="./files/main.cs" />
</ProjectSetup>

This is what your project looks like in VSCode:

![.Net project in VSCode](./images/vscode_dotnet.webp)

Still in the console, located in folder `/tmp/oracle/dotnet`, create the Docker image and run the container (and thus the script): `clear ; docker build -t oracle-dotnet . && docker run --rm -it --network oracle oracle-dotnet`.

Job done — the same result already shown at the top of this article, our .Net code has accessed the list.

## Access our Oracle DB container using NodeJS

Second in the alphabetical order, let's play with a NodeJS container.

We need a `Dockerfile`, a `package.json` and our `main.js` script:

<ProjectSetup folderName="/tmp/oracle/nodejs">
  <Guideline>
    Now, please run 'docker build -t oracle-nodejs . && docker run --rm -it --network oracle oracle-nodejs'.
  </Guideline>
  <Snippet filename="Dockerfile" source="./files/Dockerfile.part2" />
  <Snippet filename="package.json" source="./files/package.json" />
  <Snippet filename="main.js" source="./files/main.js" />
</ProjectSetup>

Still in the console, located in folder `/tmp/oracle/nodejs`, create the Docker image and run the container (and thus the script): `clear ; docker build -t oracle-nodejs . && docker run --rm -it --network oracle oracle-nodejs`.

![Using NodeJS to access the list of employees](./images/using_nodejs.webp)

Nice! As you can see, we can quite easily access our Oracle database using NodeJS.

## Access our Oracle DB container using PHP

And, last in the alphabetical order; let's finish with a PHP container.

We need a `Dockerfile` and a PHP script (*generated using AI*):

<!-- cspell:disable -->

<ProjectSetup folderName="/tmp/oracle/php">
  <Guideline>
    Now, please run 'docker build -t oracle-php . && docker run --rm -it --network oracle oracle-php'.
  </Guideline>
  <Snippet filename="Dockerfile" source="./files/Dockerfile.part3" />
  <Snippet filename="main.php" source="./files/main.php" />
</ProjectSetup>

Still in the console, located in folder `/tmp/oracle/php`, create the Docker image and run the container (and thus the script): `clear ; docker build -t oracle-php . && docker run --rm -it --network oracle oracle-php`.

![Using PHP to access the list of employees](./images/using_php.webp)

## Access our Oracle DB container using Python

Let's create a Python script now (*generated using AI*) and its `Dockerfile`; the only thing we need (except Python) is to install the `oracledb` dependency. Quite straightforward.

<!-- cspell:disable -->

<ProjectSetup folderName="/tmp/oracle/python">
  <Guideline>
    Now, please run 'docker build -t oracle-python . && docker run --rm -it --network oracle oracle-python'.
  </Guideline>
  <Snippet filename="Dockerfile" source="./files/Dockerfile.part4" />
  <Snippet filename="main.py" source="./files/main.py" />
</ProjectSetup>

Still in the console, located in folder `/tmp/oracle/python`, create the Docker image and run the container (and thus the script): `clear ; docker build -t oracle-python . && docker run --rm -it --network oracle oracle-python`.

![Using Python to access the list of employees](./images/using_python.webp)

Nice! As you can see, we can quite easily access our Oracle database using Python.

## Conclusion

You know what? I've more than 15 years of experience with PHP and just 6 months using Python and, if we look at the Dockerfile of both languages, there is no doubt at all; the one for Python is so much easier to read and to configure. I had a hard time getting the PHP one to work, and none at all for Python since it's just one dependency to install and that's all.

And if we look at PHP versus Python code, they are quite similar but, I should admit, the one for Python has my preference because we don't need to check for errors in multiple places, we can more easily define the data types of variables, the echo statement is more readable, ...
