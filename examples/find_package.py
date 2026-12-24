"""List the images and repositories that use a package.

    python find_package.py openssl

Needs GUARDARA_API_TOKEN, with the sboms:read scope.
"""

import sys

from guardara import Guardara


def main(wanted: str) -> None:
    guardara = Guardara()
    # SBOMs come oldest first, so the newest one of each name stays.
    newest = {
        (sbom["kind"], sbom["name"]): sbom["id"] for sbom in guardara.sboms()
    }
    for (_, name), id in sorted(newest.items()):
        for package in guardara.sbom(id)["packages"]:
            if wanted.lower() in package["name"].lower():
                print(name, package["purl"])


if __name__ == "__main__":
    main(sys.argv[1])
