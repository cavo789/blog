---
slug: vscode-devcontainer
title: PHP development in a devcontainer with preinstalled code quality tools
date: 2024-02-09
description: Stop fighting code quality issues. Set up a consistent PHP development environment instantly! This step-by-step guide shows you how to configure a VSCode Devcontainer with preinstalled quality and analysis tools.
authors: [christophe]
image: /img/v2/devcontainer.webp
series: Coding using a devcontainer
mainTag: php
tags:
  - code-quality
  - devcontainer
  - docker
  - php
  - vscode
language: en
updates:
  - date: 2026-12-28
    note: "The original PHP Copy/Paste Detector is no longer maintained: linked to its maintained continuation, `systemsdk/phpcpd`."
  - date: 2026-12-27
    note: "Updated Composer from 2.5.5 to 2.11.4."
  - date: 2024-02-23
    note: Install Rector automatically
  - date: 2024-02-29
    note: Install [Error Lens](https://marketplace.visualstudio.com/items?itemName=usernamehw.errorlens) and [Code Spell Checker](https://marketplace.visualstudio.com/items?itemName=streetsidesoftware.code-spell-checker)
  - date: 2026-07-30
    note: "PHP_CodeSniffer moved from squizlabs to [PHPCSStandards/PHP_CodeSniffer](https://github.com/PHPCSStandards/PHP_CodeSniffer) (Dec 2023); PHP-CS-Fixer is now v3.89.2 — Dockerfile example pins v3.46.0, update to current release"
blueskyRecordKey: 3lymrewibzk2l
---
![PHP development in a devcontainer with preinstalled code quality tools](/img/v2/devcontainer.webp)

<TLDR>
This long, step-by-step article builds a VSCode devcontainer for PHP with a full set of preinstalled code-quality tools: PHP-CS-Fixer and PHPCBF/PHPCS for auto-formatting on save, SonarLint and Intelephense for real-time bug detection, and Rector for automated codebase upgrades and refactoring suggestions — all configured once in `devcontainer.json` and `Dockerfile` so any team member gets the identical environment.
</TLDR>

Let's imagine one of the following situations:

1. You are working with several people on the same PHP project and you notice that one person or another does not comply with your quality criteria when it comes to the layout of the code. You like to use four spaces for indentation, you want the brace that marks the start of a function to be on the line, you don't want to see any more useless spaces at the end of the line, ... and damned! you notice that some people don't care about this.

2. You are working alone on a project and don't want to lose time to configure your VSCode experience. You wish to start very quickly with a lot of tools already installed in VSCode so you can put your focus to the code, not the editor.

The ultimate solution: using a `devcontainer` in VSCode.

By using a **devcontainer**, you (and your team colleague) will use a preinstalled environment and everyone will have exactly the same. You'll save yourself a lot of time by not having to configure your system, and you'll be able to start coding straight away, supported by a range of quality analysis tools.

<!-- truncate -->

## What a devcontainer does for you

Here is a PHP file as I saved it, with my worst habits on display — random indentation, trailing spaces (shown as dots), braces wherever they landed:

![Index php with poor written code](./images/index_php_bad_formatting.webp)

Now the same file, after a single <kbd>CTRL</kbd>+<kbd>S</kbd> inside the devcontainer. I changed nothing; I only saved:

![Your script has been correctly formatted this time](./images/index_php_correctly_formatted.webp)

Nothing was installed on my machine to make that happen — no PHP, no Composer, no formatter binary. And the colleague who clones the repository gets the exact same behavior, without being asked to configure anything.

## Why it works

- **The Docker image carries the tools.** PHP-CS-Fixer, PHPCS/PHPCBF and Composer are downloaded when the image is built, so they exist inside the container and nowhere else.
- **`devcontainer.json` carries the editor.** It lists the VSCode extensions to install and the settings to apply — including "format this file on save, with that binary, using that config file".
- **VSCode attaches itself to the container.** Your editor keeps running on your machine, but everything it executes happens inside the container. That's why a path like `/usr/local/bin/php-cs-fixer.phar` is perfectly valid even though it doesn't exist on your disk.

<AlertBox variant="info" title="You just want the ready-made environment?">
Then skip this whole tutorial and go to <Link to="/blog/php-devcontainer">Install a PHP Docker environment in a matter of seconds</Link>: same result, three commands, no explanations.

</AlertBox>

## Get the files

This article is written in the form of a step-by-step tutorial. If you don't want to take the time to create the configuration files yourself and download them directly, please run the commands below in a Linux console. You'll then get all the files and every time the tutorial below tells you to create a file, you'll already have it.

<Terminal typewriter source="./files/terminal-4.txt" />

<AlertBox variant="note" title="Download the very latest version">
The php_devcontainer repository will evolve over time. If you wish to download the latest version and not the one frozen for this article, please use the following commands and not the ones above:

<Terminal typewriter source="./files/terminal-3.txt" />


</AlertBox>

## 1. Create the project

Let's start immediately a new project by creating a temporary directory by running `mkdir /tmp/devcontainer_php && cd $_`.

Since we'll create a few files, please run `code .` to start Visual Studio Code (aka *VSCode*).

Create a new file called `index.php` with the PHP code below:

<Snippet filename="index.php" source="./files/index.php" />

That's the file shown at the beginning of this article, in its *before* state: VSCode saved it exactly as it was, **with a layout that was just disgusting**, extra whitespace included.

We can run that script in a browser by running `docker run -d -p 80:80 -u $(id -u):$(id -g) -v .:/var/www/html php:8.2-apache` (read <Link to="/blog/docker-php-run-script-or-website">The easiest way to run a PHP script / website</Link> post if a refresh is needed).

As you can expect, the script is running fine:

![Running the index page in a browser](./images/browser_index.webp)

<AlertBox variant="danger" title="Stop reading here if ...">
... you're one of those people who thinks *The script works, doesn't it? So why all the noise?*, **please turn off your computer and promise never to touch a single line of code again**. Even if the code *work* ... it stinks.

</AlertBox>

In this article we'll learn how to configure Visual Studio Code to come with preinstalled extensions and configured for your targeting version of PHP (would be 8.2 but you can change this very easily).

<AlertBox variant="caution" title="The technique we'll use is called devcontainer.">
**A devcontainer is a pre-configured, isolated development environment running in a Docker container, offering consistent tools and settings across different machines.**

</AlertBox>

## 2. Install first the ms-azuretools.vscode-docker VSCode extension

In VSCode, please press <kbd>CTRL</kbd>+<kbd>SHIFT</kbd>+<kbd>X</kbd> to open the `Extensions` pane and search for the Microsoft Docker extension called `ms-azuretools.vscode-docker` and if you don't have it yet, please install and enable it.

## 3. Create the devcontainer.json file

The next step is to create a folder called `.devcontainer` and, there, a file called `devcontainer.json` with the content below.

In the rest of this article, we'll come back to this file.

<Snippet filename=".devcontainer/devcontainer.json" source="./files/devcontainer.json" />

*VS Code gives such a container a random name like `serene_ganguly`. To force a stable name and group it in Docker Desktop, see <Link to="/blog/devcontainer-container-name">Devcontainer - Name Your Container and Group It in Docker Desktop</Link>.*

## 4. Create the Dockerfile file

Please continue and create a second file called `Dockerfile` with this content:

<Snippet filename="Dockerfile" source="./files/Dockerfile" />

## 5. Reopen in the container

So, we've now three files: a disgusting `index.php`, `.devcontainer/devcontainer.json` and `.devcontainer/Dockerfile`.

What we will do now is to *jump* in a Docker container. Take a look at the bottom left of your screen:

![Running in WSL](./images/running_in_wsl.webp)

You'll see something like, in my case, `WSL: Ubuntu-20.04`. *It can be different on your computer depending on your operating system.* What VSCode says here is *I'm coding on my machine*.

Click on that status or, as an alternative way, press <kbd>CTRL</kbd>+<kbd>SHIFT</kbd>+<kbd>P</kbd> to open the *Command Palette* and then search for `Reopen in Container` and press <kbd>Enter</kbd>.

![Reopen in Container](./images/reopen_in_container.webp)

Visual Studio Code will do a lot of stuff and, the first time, it can take a few minutes.

![Now, you're in the container](./images/dev_container_vscode.webp)

## 6. Working in the container

Now the magic happens: please reopen the so badly formatted `index.php` file and save the file **without any changes**. Just press <kbd>CTRL</kbd>+<kbd>S</kbd> and tadaaa 🎉🎉🎉 — you get the reformatted file shown at the beginning of this article.

<AlertBox variant="info" title="How is this possible?">
This is because we taught VSCode to use a specific formatter for our PHP file and we told him to format the file each time it's saved. And do you know where we did it? In our `.devcontainer/devcontainer.json` and `.devcontainer/Dockerfile` files, of course!

**This is why we're working in a Devcontainer!** We've done the configuration once and for all, so all we have to do is reuse it, whatever the PHP project.

</AlertBox>

## The tools (pick the ones you need)

The five sections below are independent from each other: each one covers a tool that is already installed in the container, what it catches, and where it was declared. Read the ones that matter to you and skip the rest — the environment works with all of them enabled anyway.

### The first tool we've used here is PHP-CS-Fixer

When we save a file in VSCode, we have configured a *formatter* which will adapt the layout of the file according to the rules we have determined. For example, the number of spaces for indentation or the fact that braces must be aligned (and many other things). That tool is [PHP-CS-Fixer](https://github.com/PHP-CS-Fixer/PHP-CS-Fixer).

But let's understand when `PHP-CS-Fixer` was installed...

Please reopen your `.devcontainer/devcontainer.json` file and look at the highlighted lines below:

<Snippet filename=".devcontainer/devcontainer.json" source="./files/devcontainer.part2.json" />

So, we're asking VSCode to, for PHP files, run a `formatter` when the file is saved and the tool to use for the formatting is `junstyle.php-cs-fixer`. Look directly at the end, in the `extensions` section, we instruct VSCode to install that extension.

We also instruct VSCode to automatically save the file as soon as the focus changes i.e. for instance, if we select another file, if we click elsewhere (no more in the editor), ...

Finally, `junstyle.php-cs-fixer` requires some settings that we need to initialize like f.i. `php-cs-fixer.executablePath`.

Right now, you can think: *Wait a minute, I don't have the `/usr/local/bin/php-cs-fixer.phar` file on my computer.* And you are probably right but think again: are you coding *on your computer* or are you *inside a Docker container*?

By running VSCode in a container, you're *no more* on your machine.

And now, you need to take a look at the third file we've created: `Dockerfile`.

Please reopen the `.devcontainer/Dockerfile` file and look at the highlighted lines below:

<Snippet filename=".devcontainer/Dockerfile" source="./files/Dockerfile.part2" />

That file will instruct VSCode to download a `php:8.2-fpm` Docker image and to install `PHP-CS-Fixer` (since `PHPCSFIXER_INSTALL` has been set to `true`).

The version `3.46.0` of the `PHP-CS-Fixer` executable will be downloaded and stored, in the Docker image, as `usr/local/bin/php-cs-fixer.phar`. This is why, in our `devcontainer.json` we can write `"php-cs-fixer.executablePath": "/usr/local/bin/php-cs-fixer.phar",`, because we've already downloaded and installed the executable.

<AlertBox variant="info" title="Need to check?">
Still in VSCode, open a terminal by pressing <kbd>CTRL</kbd>+<kbd>´</kbd> and, in the prompt, type `ls -l /usr/local/bin`. As you can see, `php-cs-fixer.phar` is well there. *It was downloaded and installed by VSCode when you jumped into the container.*

![The php-cs-fixer.phar binary is well there](./images/php-cs-fixer-phar.webp)

</AlertBox>

#### PHP-CS-FIXER - Configuration file

The `.devcontainer/devcontainer.json` file also contains this line: `"php-cs-fixer.config": "/var/www/html/.config/.php-cs-fixer.php"`.

So, we can have our own configuration file for `PHP-CS-Fixer` (with our own rules) and that file has to be created in a folder called `.config` and should be named `.php-cs-fixer.php`.

Let's try and this time we'll make sure all our PHP files will have a header block with our copyright or license information or anything else.

In VSCode, please create the `.config` folder and there the `.php-cs-fixer.php` file with this content:

<Snippet filename=".config/.php-cs-fixer.php" source="./files/.php-cs-fixer.php" />

Please also create a second file called `licenseHeader.txt` file with the content you wish, f.i.:

<Snippet filename=".config/licenseHeader.txt" source="./files/licenseHeader.txt" />

Now, please reopen your `index.php` file and just press <kbd>CTRL</kbd>+<kbd>S</kbd> to save the file again and tadaaa...

![A license block is automatically added by php-cs-fixer](./images/license.gif)

As you can see, when formatting the file, `PHP-CS-Fixer` will also, now, injects our header.

<AlertBox variant="info" title="Lots of options are explained here">
Please go to [https://mlocati.github.io/php-cs-fixer-configurator](https://mlocati.github.io/php-cs-fixer-configurator) or [https://github.com/PHP-CS-Fixer/PHP-CS-Fixer](https://github.com/PHP-CS-Fixer/PHP-CS-Fixer) to learn more about the php-cs-fixer configuration file options.

</AlertBox>

#### PHP-CS-FIXER - Fix all files at once

One step further: is it possible to run `PHP-CS-Fixer` not just on the file being edited in VSCode but on all files in your repository. **Yes, of course.**

In VSCode, please press <kbd>CTRL</kbd>+<kbd>´</kbd> (or click on the `View` menu then `Terminal`) to open a terminal. Make sure you're in the `/var/www/html` folder (run `cd /var/www/html` if needed) and run the following command:

<Terminal typewriter>
$ /usr/local/bin/php-cs-fixer.phar fix --config /var/www/html/.config/.php-cs-fixer.php .
</Terminal>

This will run `PHP-CS-Fixer` on all your codebase (`.`). If you want to exclude some folders, open the `.config/.php-cs-fixer.php` file and update the `exclude` array.

### The second set of tools is PHPCBF and PHPCS

Our `Dockerfile` container was configured to download and install [PHP_CodeSniffer](https://github.com/PHPCSStandards/PHP_CodeSniffer) tools called `phpcbf` and `phpcs`.

`phpcbf` is a `Code beautifier` tool: just like `PHP-CS-Fixer`, `phpcbf` will make some minor changes to your files accordingly to enabled rules.

For instance, please update your `index.php` script with this content:

<Snippet filename="index.php" source="./files/index.part2.php" />

What's wrong with this syntax? Almost nothing but ... the standard (`PSR12`) ask to put one space after the `if` keyword and one space before and after `else`.

<AlertBox variant="note" title="PHP-CS-Fixer will be called when you save the file">
Did you've noticed? You have copied/pasted the script below where there were no spaces before and after the `else` keyword. But as soon as you save the file, boum, the file is refactored by `PHP-CS-Fixer` and, among other things, spaces have been added before and after `else` but not for `if`. This is because, actually, there is not ONE MAGIC TOOL for everything. Sometimes `PHP-CS-Fixer` can't make some changes but `PHPCBF` well or the opposite.

</AlertBox>

Like for `PHP-CS-Fixer`, we already have installed `PHPCBF` and `PHPCS` in our container. See your `.devcontainer/devcontainer.json` file:

<Snippet filename=".devcontainer/devcontainer.json" source="./files/devcontainer.part3.json" />

And the two executables `/usr/local/bin/phpcbf.phar` and `/usr/local/bin/phpcs.phar` have been downloaded thanks to your `Dockerfile`. Just take a look if needed.

#### PHPCS and PHPCBF - Configuration file

In VSCode, please create in the `.config` folder a file called `phpcs.xml` file with this content:

<Snippet filename=".config/phpcs.xml" source="./files/phpcs.xml" />

Now, since we have defined our coding standard (`PSR12` here), just display the `index.php` script again:

![PHPCS in VSCode](./images/vscode_phpcs.webp)

Open a terminal by pressing <kbd>CTRL</kbd>+<kbd>´</kbd> (or by clicking on the `View` menu then `Terminal`) and run this command:

<Terminal typewriter>
$ /usr/local/bin/phpcs.phar --standard=/var/www/html/.config/phpcs.xml /var/www/html/index.php
</Terminal>

And you'll get this output:

<Terminal source="./files/terminal-2.txt" />

There is one warning and one error concerning *coding convention violation* and the nice thing is **phpcbf can fix some**.

Now, run almost the same command but no more `phpcs` (to detect violations) but `phpcbf` (to fix them -the ones that can be fixed automatically-).

<Terminal typewriter>
$ /usr/local/bin/phpcbf.phar --standard=/var/www/html/.config/phpcs.xml /var/www/html/index.php
</Terminal>

You'll get this:

<Terminal source="./files/terminal-1.txt" />

And, indeed, if you look at your PHP script, now, there is a space after the `if` keyword.

#### PHPCS and PHPCBF - All files at once

You've probably already understood the syntax. Just use the `.` to scan the entire codebase:

1. To fix violations, run `/usr/local/bin/phpcbf.phar  --standard=/var/www/html/.config/phpcs.xml .`
2. To scan remaining violations, run `/usr/local/bin/phpcs.phar  --standard=/var/www/html/.config/phpcs.xml .`.

### The third tool is SonarLint

Here too, SonarLint was already installed in our Docker container thanks our `.devcontainer/devcontainer.json` file:

<Snippet filename=".devcontainer/devcontainer.json" source="./files/devcontainer.part4.json" />

<AlertBox variant="note" title="It's only a VSCode extension">
SonarLint doesn't need an external tool; it's a stand-alone VSCode extension so no need to foresee something in our `Dockerfile`.

</AlertBox>

So, please reopen the `index.php` file you have, and now pay attention to the `echo sayHello()` line:

<Snippet filename="index.php" source="./files/index.part3.php" />

![SonarLint is seeing something](./images/sonarlint_underline.webp)

Move the mouse cursor on the `sayHello()` variable and get extra information from SonarLint as a popup. You can, too, press <kbd>CTRL</kbd>+<kbd>SHIFT</kbd>+<kbd>M</kbd> to show the `Problems` pane (or menu `View` then `Problems`) to get the list of every SonarLint problems encountered in the current file and, too, in any file you'll open from now.

![SonarLint explained](./images/sonarlint_explained.webp)

One solution would be to update the prototype of `sayHello` like this: `function sayHello($firstname = "")`.

<AlertBox variant="caution" title="SonarLint prevents bugs!">
Unlike the tools we've seen here above, it's no longer about formatting, **but about alerting the developer to potential bugs and fatal errors as they write their code.**

</AlertBox>

### The fourth tool is Intelephense

Next to `SonarLint`, there is also `Intelephense` who will also detect a certain number of potential bugs.

In the previous example; when the prototype was `function sayHello($firstname)`, `Intelephense` was also alerting the developer about the missing parameter.

<Snippet filename="index.php" source="./files/index.part4.php" />

![Intelephense in action](./images/intelephense.webp)

<AlertBox variant="caution" title="We need several tools">
This example illustrates this point: to date, in February 2024, we still have to juggle with several extensions and tools to achieve clean, bug-free code.

</AlertBox>

### The best for last, the fifth tool is Rector

Rector is a tremendous application to scan and automatically upgrade your codebase to a given version of PHP and this means, too, to inspect how you're coding.

Perhaps you're still using a way of programming that's worthy of PHP 5.4 but unworthy of a modern developer who's up to date with the latest developments.

<AlertBox variant="info" title="Rector is my private coach">
I really LOVE Rector since he'll help me to learn new features of PHP. When I run it on any of my codebase, I can see where I can improve my code by refactoring some part and do better.

**I REALLY LOVE RECTOR.**

</AlertBox>

This time, we'll need to install Rector for our project and for this, we'll follow the official documentation: [https://github.com/rectorphp/rector?tab=readme-ov-file#install](https://github.com/rectorphp/rector?tab=readme-ov-file#install) but ... it's already done in our `.devcontainer/devcontainer.json` file.

If you reopen it, take a look at the `postCreateCommand` node:

<Snippet filename=".devcontainer/devcontainer.json" source="./files/devcontainer.part5.json" />

Rector will be added to the `composer.json` file (and the file will be created if not yet present).

<AlertBox variant="info" title="`Composer` has been installed in our `Dockerfile`">
If you're thinking *Yes, but I haven't installed composer...*, well, it's wrong. We installed it in our container. See again your `.devcontainer/Dockerfile` if needed.

</AlertBox>

#### Rector - configuration file

<AlertBox variant="caution" title="Skip this chapter if you have already downloaded the configuration files" />

The second step in the installation guide asks us to run the command below. When prompted, please answer `yes` to create your `rector.php` configuration file.

<Terminal typewriter>
$ vendor/bin/rector
</Terminal>

Finally, open the `rector.php` configuration file and update it like this:

<Snippet filename="rector.php" source="./files/rector.php" />

<AlertBox variant="caution" title="Tell to Rector which PHP version you use">
Rector will suggest you changes but to do this, he needs to know which version of PHP you're running. Indeed, Rector won't suggest PHP 8.2 syntax f.i. if you're still running on an older version (see [PHP Version Features](https://getrector.com/documentation/php-version-features)).

</AlertBox>

<AlertBox variant="info" title="On my side, I prefer to put all configuration files in a .config folder">
You've noticed that Rector has created his configuration file in the root directory of your project. I prefer to move it to the `.config` folder.

</AlertBox>

#### Run Rector

To illustrate what Rector can do, please edit the `index.php` with this content, once again:

<Snippet filename="index.php" source="./files/index.part5.php" />

In a terminal, run `vendor/bin/rector process index.php --dry-run --config .config/rector.php` as we did before.

![Rector is simplifying our sayHello function](./images/rector_say_hello.webp)

Take a look at the image above. In red, your current code and, yes, we knew that, didn't we, the code quality is poor.

Indeed, one concept in clean code approach is to avoid using the `if ... else ...` conditional statement. Most probably, we don't need `else` (see [https://phpmd.org/rules/cleancode.html#elseexpression](https://phpmd.org/rules/cleancode.html#elseexpression)).

Rector suggests removing completely the `if .. else ...` expression and to use a [ternary expression](https://github.com/rectorphp/rector/blob/main/docs/rector_rules_overview.md#simplifyifelsetoternaryrector). And, also, to directly return the value instead of using a dummy `$text` variable.

And that's correct, we can write `return $firstname == "" ? "Hello World!" : "Hello " . $firstname;` to get the exact same thing.

And if you think it's over, you're wrong. Rector now looks at our function parameter and understands it's a string so he'll suggest [adding a type hint](https://github.com/rectorphp/rector/blob/main/docs/rector_rules_overview.md#strictstringparamconcatrector) and, too, to [add a return type](https://github.com/rectorphp/rector/blob/main/docs/rector_rules_overview.md#returntypefromstrictscalarreturnexprrector) for the same reason.

Since we've analyzed the suggestions of Rector and we agree with, please rerun the same command but, this time, without, the `--dry-run` flag.

<Terminal typewriter>
$ vendor/bin/rector process index.php --config .config/rector.php
</Terminal>

Rector has updated our `index.php` file! **Now, our function is just one line and no more seven. Nice improvement!**

Our new, improved, code is now:

<Snippet filename="index.php" source="./files/index.part6.php" />

Rector is **absolutely brilliantly powerful**. Learn more about it by reading carefully his documentation site: [https://getrector.com/documentation/](https://getrector.com/documentation/).

<AlertBox variant="info" title="The programmer has the last word, but for how much longer?">
We can do one more improvement by extracting the `Hello` prefix. Rector has not yet seen this, but for how long?

<Snippet filename="index.php" source="./files/index.part7.php" />


</AlertBox>

#### Rector - All files at once

Back in your terminal and run the command below to scan your entire codebase.

<Terminal typewriter>
$ vendor/bin/rector process . --dry-run --config .config/rector.php
</Terminal>

##### Dry-run means no changes are made, just displayed

When running Rector using `vendor/bin/rector process . --dry-run --config .config/rector.php`, no files will be rewritten. Rector will only suggest changes.

If you allow Rector to make changes to your files, run `vendor/bin/rector process . --config .config/rector.php` instead but, here, you need to be sure it's OK.

<AlertBox variant="info" title="Code versioning using f.i. GitHub">
If you're using a code versioning system, you can push your actual codebase to GitHub, create a new branch like for instance `refactoring` then run Rector safely on your disk. If something should be broken, you can always retrieve your source before any changes.

</AlertBox>

### And we can add more tools

There are still several code analysis tools for PHP:

- [phpstan](https://phpstan.org/),
- [psalm](https://psalm.dev/),
- [PHP Copy/Paste Detector](https://github.com/systemsdk/phpcpd) (requires PHP 8.4 or later),
- [PHP Magic Number Detector](https://github.com/povils/phpmnd),
- ...

You can certainly also add them to your container.

### Extensions

Some extensions will be automatically installed:

- [bmewburn.vscode-intelephense-client](https://marketplace.visualstudio.com/items?itemName=bmewburn.vscode-intelephense-client) - PHP code intelligence for Visual Studio Code,
- [junstyle.php-cs-fixer](https://marketplace.visualstudio.com/items?itemName=junstyle.php-cs-fixer) - PHP CS Fixer extension for VS Code, php formatter, php code beautify tool, format html,
- [ms-azuretools.vscode-docker](https://marketplace.visualstudio.com/items?itemName=ms-azuretools.vscode-docker) - Makes it easy to create, manage, and debug containerized applications,
- [sonarsource.sonarlint-vscode](https://marketplace.visualstudio.com/items?itemName=sonarsource.sonarlint-vscode) - Linter to detect & fix coding issues locally in JS/TS, Python, PHP, Java, C, C++, C#, Go, IaC. Use with SonarQube & SonarCloud for optimal team performance.,
- [streetsidesoftware.code-spell-checker](https://marketplace.visualstudio.com/items?itemName=streetsidesoftware.code-spell-checker) - Spelling checker for source code,
- [usernamehw.errorlens](https://marketplace.visualstudio.com/items?itemName=usernamehw.errorlens) - Improve highlighting of errors, warnings and other language diagnostics,
- [ValeryanM.vscode-phpsab](https://marketplace.visualstudio.com/items?itemName=ValeryanM.vscode-phpsab) - PHP Sniffer & Beautifier for Visual Studio Code and
- [zobo.php-intellisense](https://marketplace.visualstudio.com/items?itemName=zobo.php-intellisense) - Advanced Autocompletion and Refactoring support for PHP

## Conclusion

Remember the colleague from the beginning of this article, the one who doesn't indent the way you do? There's nothing left to ask them. The rules aren't in a wiki page or in a code-review comment anymore, they're in two versioned files — `devcontainer.json` and `Dockerfile` — and they apply the moment the project is opened, on every machine, identically.

That's really the shift: the environment stops being something each developer builds, and becomes something the repository provides.

If you'd rather run these tools on demand instead of baking them into an image, see <Link to="/blog/php-jakzal-phpqa">jakzal/phpqa</Link>. And to make sure none of this development tooling ever ends up in your production image, read <Link to="/blog/docker-prod-devcontainer">One Docker Image for Production and Devcontainers - The Clean Way</Link>.
