/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/pickd.json`.
 */
export type Pickd = {
  address: "C8Vv2PrJ5gv9bTJHPtFpBSmGhhHeCgQCTj5ZH4Z6zCqm";
  metadata: {
    name: "pickd";
    version: "0.1.0";
    spec: "0.1.0";
    description: "Created with Anchor";
  };
  instructions: [
    {
      name: "abortDelegatedRound";
      discriminator: [123, 20, 105, 209, 2, 170, 147, 50];
      accounts: [
        {
          name: "payer";
          writable: true;
          signer: true;
        },
        {
          name: "roundAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [114, 111, 117, 110, 100];
              },
              {
                kind: "arg";
                path: "series";
              },
              {
                kind: "arg";
                path: "id";
              },
            ];
          };
        },
        {
          name: "magicProgram";
          address: "Magic11111111111111111111111111111111111111";
        },
        {
          name: "magicContext";
          writable: true;
          address: "MagicContext1111111111111111111111111111111";
        },
      ];
      args: [
        {
          name: "series";
          type: "u8";
        },
        {
          name: "id";
          type: "u64";
        },
      ];
    },
    {
      name: "abortRound";
      discriminator: [15, 165, 47, 198, 108, 207, 150, 208];
      accounts: [
        {
          name: "roundAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [114, 111, 117, 110, 100];
              },
              {
                kind: "arg";
                path: "series";
              },
              {
                kind: "arg";
                path: "id";
              },
            ];
          };
        },
      ];
      args: [
        {
          name: "series";
          type: "u8";
        },
        {
          name: "id";
          type: "u64";
        },
      ];
    },
    {
      name: "acceptAuthority";
      discriminator: [107, 86, 198, 91, 33, 12, 107, 160];
      accounts: [
        {
          name: "newAuthority";
          signer: true;
        },
        {
          name: "pickdAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [112, 105, 99, 107, 100];
              },
            ];
          };
        },
      ];
      args: [];
    },
    {
      name: "boostCallback";
      discriminator: [68, 163, 126, 86, 173, 157, 35, 113];
      accounts: [
        {
          name: "vrfProgramIdentity";
          docs: [
            "Scoped VRF identity PDA, bound to this program. Its presence as a signer proves",
            "the callback was issued by the VRF program for this program.",
          ];
          signer: true;
          address: "31djNkPYPmjuc263QoczYKZR3eC5MCwvVvKfn4HVsQCZ";
        },
        {
          name: "roundAccount";
          writable: true;
        },
      ];
      args: [
        {
          name: "randomness";
          type: {
            array: ["u8", 32];
          };
        },
      ];
    },
    {
      name: "cancelAuthorityTransfer";
      discriminator: [94, 131, 125, 184, 183, 24, 125, 229];
      accounts: [
        {
          name: "authority";
          signer: true;
          relations: ["pickdAccount"];
        },
        {
          name: "pickdAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [112, 105, 99, 107, 100];
              },
            ];
          };
        },
      ];
      args: [];
    },
    {
      name: "claim";
      discriminator: [62, 198, 214, 193, 213, 159, 108, 210];
      accounts: [
        {
          name: "payer";
          writable: true;
          signer: true;
        },
        {
          name: "player";
        },
        {
          name: "pickdAccount";
          pda: {
            seeds: [
              {
                kind: "const";
                value: [112, 105, 99, 107, 100];
              },
            ];
          };
        },
        {
          name: "roundAccount";
          pda: {
            seeds: [
              {
                kind: "const";
                value: [114, 111, 117, 110, 100];
              },
              {
                kind: "arg";
                path: "series";
              },
              {
                kind: "arg";
                path: "id";
              },
            ];
          };
        },
        {
          name: "entryAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [101, 110, 116, 114, 121];
              },
              {
                kind: "account";
                path: "roundAccount";
              },
              {
                kind: "arg";
                path: "preset";
              },
              {
                kind: "account";
                path: "player";
              },
            ];
          };
        },
        {
          name: "tableAccount";
        },
        {
          name: "playerStats";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [115, 116, 97, 116, 115];
              },
              {
                kind: "account";
                path: "player";
              },
              {
                kind: "arg";
                path: "preset";
              },
            ];
          };
        },
        {
          name: "usdcMint";
        },
        {
          name: "playerToken";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "account";
                path: "player";
              },
              {
                kind: "account";
                path: "tokenProgram";
              },
              {
                kind: "account";
                path: "usdcMint";
              },
            ];
            program: {
              kind: "const";
              value: [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89,
              ];
            };
          };
        },
        {
          name: "vault";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "account";
                path: "tableAccount";
              },
              {
                kind: "account";
                path: "tokenProgram";
              },
              {
                kind: "account";
                path: "usdcMint";
              },
            ];
            program: {
              kind: "const";
              value: [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89,
              ];
            };
          };
        },
        {
          name: "tokenProgram";
        },
        {
          name: "associatedTokenProgram";
          address: "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";
        },
        {
          name: "systemProgram";
          address: "11111111111111111111111111111111";
        },
      ];
      args: [
        {
          name: "series";
          type: "u8";
        },
        {
          name: "id";
          type: "u64";
        },
        {
          name: "preset";
          type: "u8";
        },
      ];
    },
    {
      name: "delegateRound";
      discriminator: [4, 60, 37, 224, 19, 130, 106, 111];
      accounts: [
        {
          name: "payer";
          writable: true;
          signer: true;
        },
        {
          name: "bufferRoundAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [98, 117, 102, 102, 101, 114];
              },
              {
                kind: "account";
                path: "roundAccount";
              },
            ];
            program: {
              kind: "const";
              value: [
                165,
                92,
                80,
                180,
                91,
                93,
                2,
                1,
                188,
                46,
                203,
                43,
                136,
                128,
                155,
                190,
                216,
                224,
                109,
                60,
                76,
                77,
                128,
                50,
                186,
                80,
                205,
                169,
                163,
                177,
                206,
                144,
              ];
            };
          };
        },
        {
          name: "delegationRecordRoundAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [100, 101, 108, 101, 103, 97, 116, 105, 111, 110];
              },
              {
                kind: "account";
                path: "roundAccount";
              },
            ];
            program: {
              kind: "account";
              path: "delegationProgram";
            };
          };
        },
        {
          name: "delegationMetadataRoundAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110,
                  45,
                  109,
                  101,
                  116,
                  97,
                  100,
                  97,
                  116,
                  97,
                ];
              },
              {
                kind: "account";
                path: "roundAccount";
              },
            ];
            program: {
              kind: "account";
              path: "delegationProgram";
            };
          };
        },
        {
          name: "roundAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [114, 111, 117, 110, 100];
              },
              {
                kind: "arg";
                path: "series";
              },
              {
                kind: "arg";
                path: "id";
              },
            ];
          };
        },
        {
          name: "validator";
          address: "MEUGGrYPxKk17hCr7wpT6s8dtNokZj5U2L57vjYMS8e";
        },
        {
          name: "systemProgram";
          address: "11111111111111111111111111111111";
        },
        {
          name: "ownerProgram";
          address: "C8Vv2PrJ5gv9bTJHPtFpBSmGhhHeCgQCTj5ZH4Z6zCqm";
        },
        {
          name: "delegationProgram";
          address: "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh";
        },
      ];
      args: [
        {
          name: "series";
          type: "u8";
        },
        {
          name: "id";
          type: "u64";
        },
      ];
    },
    {
      name: "endRound";
      discriminator: [54, 47, 1, 200, 250, 6, 144, 63];
      accounts: [
        {
          name: "payer";
          writable: true;
          signer: true;
        },
        {
          name: "roundAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [114, 111, 117, 110, 100];
              },
              {
                kind: "arg";
                path: "series";
              },
              {
                kind: "arg";
                path: "id";
              },
            ];
          };
        },
        {
          name: "magicProgram";
          address: "Magic11111111111111111111111111111111111111";
        },
        {
          name: "magicContext";
          writable: true;
          address: "MagicContext1111111111111111111111111111111";
        },
      ];
      args: [
        {
          name: "series";
          type: "u8";
        },
        {
          name: "id";
          type: "u64";
        },
      ];
    },
    {
      name: "initPickd";
      discriminator: [37, 160, 218, 223, 218, 29, 213, 6];
      accounts: [
        {
          name: "authority";
          writable: true;
          signer: true;
        },
        {
          name: "pickdAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [112, 105, 99, 107, 100];
              },
            ];
          };
        },
        {
          name: "usdcMint";
        },
        {
          name: "program";
          address: "C8Vv2PrJ5gv9bTJHPtFpBSmGhhHeCgQCTj5ZH4Z6zCqm";
        },
        {
          name: "programData";
        },
        {
          name: "tokenProgram";
        },
        {
          name: "associatedTokenProgram";
          address: "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";
        },
        {
          name: "systemProgram";
          address: "11111111111111111111111111111111";
        },
      ];
      args: [
        {
          name: "keeper";
          type: "pubkey";
        },
      ];
    },
    {
      name: "joinTable";
      discriminator: [14, 117, 84, 51, 95, 146, 171, 70];
      accounts: [
        {
          name: "player";
          writable: true;
          signer: true;
        },
        {
          name: "pickdAccount";
          pda: {
            seeds: [
              {
                kind: "const";
                value: [112, 105, 99, 107, 100];
              },
            ];
          };
        },
        {
          name: "roundAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [114, 111, 117, 110, 100];
              },
              {
                kind: "arg";
                path: "series";
              },
              {
                kind: "arg";
                path: "id";
              },
            ];
          };
        },
        {
          name: "tableAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [116, 97, 98, 108, 101];
              },
              {
                kind: "account";
                path: "roundAccount";
              },
              {
                kind: "arg";
                path: "preset";
              },
              {
                kind: "arg";
                path: "tableIndex";
              },
            ];
          };
        },
        {
          name: "entryAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [101, 110, 116, 114, 121];
              },
              {
                kind: "account";
                path: "roundAccount";
              },
              {
                kind: "arg";
                path: "preset";
              },
              {
                kind: "account";
                path: "player";
              },
            ];
          };
        },
        {
          name: "playerStats";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [115, 116, 97, 116, 115];
              },
              {
                kind: "account";
                path: "player";
              },
              {
                kind: "arg";
                path: "preset";
              },
            ];
          };
        },
        {
          name: "usdcMint";
        },
        {
          name: "playerToken";
          writable: true;
        },
        {
          name: "vault";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "account";
                path: "tableAccount";
              },
              {
                kind: "account";
                path: "tokenProgram";
              },
              {
                kind: "account";
                path: "usdcMint";
              },
            ];
            program: {
              kind: "const";
              value: [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89,
              ];
            };
          };
        },
        {
          name: "tokenProgram";
        },
        {
          name: "systemProgram";
          address: "11111111111111111111111111111111";
        },
        {
          name: "associatedTokenProgram";
          address: "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";
        },
      ];
      args: [
        {
          name: "series";
          type: "u8";
        },
        {
          name: "id";
          type: "u64";
        },
        {
          name: "preset";
          type: "u8";
        },
        {
          name: "tableIndex";
          type: "u32";
        },
        {
          name: "picks";
          type: {
            array: ["u8", 3];
          };
        },
        {
          name: "name";
          type: "string";
        },
      ];
    },
    {
      name: "lockRound";
      discriminator: [68, 124, 43, 230, 30, 44, 248, 227];
      accounts: [
        {
          name: "pickdAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [112, 105, 99, 107, 100];
              },
            ];
          };
        },
        {
          name: "roundAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [114, 111, 117, 110, 100];
              },
              {
                kind: "arg";
                path: "series";
              },
              {
                kind: "arg";
                path: "id";
              },
            ];
          };
        },
      ];
      args: [
        {
          name: "series";
          type: "u8";
        },
        {
          name: "id";
          type: "u64";
        },
      ];
    },
    {
      name: "openRound";
      discriminator: [66, 235, 123, 240, 8, 35, 185, 159];
      accounts: [
        {
          name: "payer";
          writable: true;
          signer: true;
        },
        {
          name: "pickdAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [112, 105, 99, 107, 100];
              },
            ];
          };
        },
        {
          name: "roundAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [114, 111, 117, 110, 100];
              },
              {
                kind: "arg";
                path: "series";
              },
              {
                kind: "arg";
                path: "id";
              },
            ];
          };
        },
        {
          name: "systemProgram";
          address: "11111111111111111111111111111111";
        },
      ];
      args: [
        {
          name: "series";
          type: "u8";
        },
        {
          name: "id";
          type: "u64";
        },
      ];
    },
    {
      name: "processUndelegation";
      discriminator: [196, 28, 41, 206, 48, 37, 51, 167];
      accounts: [
        {
          name: "baseAccount";
          writable: true;
        },
        {
          name: "buffer";
          pda: {
            seeds: [
              {
                kind: "const";
                value: [
                  117,
                  110,
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  101,
                  45,
                  98,
                  117,
                  102,
                  102,
                  101,
                  114,
                ];
              },
              {
                kind: "account";
                path: "baseAccount";
              },
            ];
            program: {
              kind: "const";
              value: [
                181,
                183,
                0,
                225,
                242,
                87,
                58,
                192,
                204,
                6,
                34,
                1,
                52,
                74,
                207,
                151,
                184,
                53,
                6,
                235,
                140,
                229,
                25,
                152,
                204,
                98,
                126,
                24,
                147,
                128,
                167,
                62,
              ];
            };
          };
        },
        {
          name: "payer";
          writable: true;
        },
        {
          name: "systemProgram";
          address: "11111111111111111111111111111111";
        },
      ];
      args: [
        {
          name: "accountSeeds";
          type: {
            vec: "bytes";
          };
        },
      ];
    },
    {
      name: "proposeAuthority";
      discriminator: [20, 148, 236, 198, 76, 119, 99, 142];
      accounts: [
        {
          name: "authority";
          signer: true;
          relations: ["pickdAccount"];
        },
        {
          name: "pickdAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [112, 105, 99, 107, 100];
              },
            ];
          };
        },
      ];
      args: [
        {
          name: "pendingAuthority";
          type: "pubkey";
        },
      ];
    },
    {
      name: "refund";
      discriminator: [2, 96, 183, 251, 63, 208, 46, 46];
      accounts: [
        {
          name: "payer";
          writable: true;
          signer: true;
        },
        {
          name: "player";
        },
        {
          name: "pickdAccount";
          pda: {
            seeds: [
              {
                kind: "const";
                value: [112, 105, 99, 107, 100];
              },
            ];
          };
        },
        {
          name: "roundAccount";
          pda: {
            seeds: [
              {
                kind: "const";
                value: [114, 111, 117, 110, 100];
              },
              {
                kind: "arg";
                path: "series";
              },
              {
                kind: "arg";
                path: "id";
              },
            ];
          };
        },
        {
          name: "entryAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [101, 110, 116, 114, 121];
              },
              {
                kind: "account";
                path: "roundAccount";
              },
              {
                kind: "arg";
                path: "preset";
              },
              {
                kind: "account";
                path: "player";
              },
            ];
          };
        },
        {
          name: "tableAccount";
          writable: true;
        },
        {
          name: "playerStats";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [115, 116, 97, 116, 115];
              },
              {
                kind: "account";
                path: "player";
              },
              {
                kind: "arg";
                path: "preset";
              },
            ];
          };
        },
        {
          name: "usdcMint";
        },
        {
          name: "playerToken";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "account";
                path: "player";
              },
              {
                kind: "account";
                path: "tokenProgram";
              },
              {
                kind: "account";
                path: "usdcMint";
              },
            ];
            program: {
              kind: "const";
              value: [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89,
              ];
            };
          };
        },
        {
          name: "vault";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "account";
                path: "tableAccount";
              },
              {
                kind: "account";
                path: "tokenProgram";
              },
              {
                kind: "account";
                path: "usdcMint";
              },
            ];
            program: {
              kind: "const";
              value: [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89,
              ];
            };
          };
        },
        {
          name: "tokenProgram";
        },
        {
          name: "associatedTokenProgram";
          address: "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";
        },
        {
          name: "systemProgram";
          address: "11111111111111111111111111111111";
        },
      ];
      args: [
        {
          name: "series";
          type: "u8";
        },
        {
          name: "id";
          type: "u64";
        },
        {
          name: "preset";
          type: "u8";
        },
      ];
    },
    {
      name: "scheduleTicks";
      discriminator: [243, 206, 0, 155, 207, 136, 85, 251];
      accounts: [
        {
          name: "magicProgram";
        },
        {
          name: "payer";
          writable: true;
          signer: true;
        },
        {
          name: "roundAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [114, 111, 117, 110, 100];
              },
              {
                kind: "arg";
                path: "series";
              },
              {
                kind: "arg";
                path: "id";
              },
            ];
          };
        },
        {
          name: "program";
        },
      ];
      args: [
        {
          name: "series";
          type: "u8";
        },
        {
          name: "id";
          type: "u64";
        },
      ];
    },
    {
      name: "setKeeper";
      discriminator: [102, 94, 23, 78, 157, 222, 243, 214];
      accounts: [
        {
          name: "authority";
          signer: true;
          relations: ["pickdAccount"];
        },
        {
          name: "pickdAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [112, 105, 99, 107, 100];
              },
            ];
          };
        },
      ];
      args: [
        {
          name: "keeper";
          type: "pubkey";
        },
      ];
    },
    {
      name: "settleTable";
      discriminator: [137, 147, 185, 185, 80, 61, 145, 115];
      accounts: [
        {
          name: "roundAccount";
          pda: {
            seeds: [
              {
                kind: "const";
                value: [114, 111, 117, 110, 100];
              },
              {
                kind: "arg";
                path: "series";
              },
              {
                kind: "arg";
                path: "id";
              },
            ];
          };
        },
        {
          name: "tableAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [116, 97, 98, 108, 101];
              },
              {
                kind: "account";
                path: "roundAccount";
              },
              {
                kind: "arg";
                path: "preset";
              },
              {
                kind: "arg";
                path: "tableIndex";
              },
            ];
          };
        },
      ];
      args: [
        {
          name: "series";
          type: "u8";
        },
        {
          name: "id";
          type: "u64";
        },
        {
          name: "preset";
          type: "u8";
        },
        {
          name: "tableIndex";
          type: "u32";
        },
      ];
    },
    {
      name: "startRound";
      discriminator: [144, 144, 43, 7, 193, 42, 217, 215];
      accounts: [
        {
          name: "payer";
          writable: true;
          signer: true;
        },
        {
          name: "roundAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [114, 111, 117, 110, 100];
              },
              {
                kind: "arg";
                path: "series";
              },
              {
                kind: "arg";
                path: "id";
              },
            ];
          };
        },
        {
          name: "oracleQueue";
          writable: true;
        },
        {
          name: "programIdentity";
          pda: {
            seeds: [
              {
                kind: "const";
                value: [105, 100, 101, 110, 116, 105, 116, 121];
              },
            ];
          };
        },
        {
          name: "vrfProgram";
          address: "Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz";
        },
        {
          name: "slotHashes";
          address: "SysvarS1otHashes111111111111111111111111111";
        },
        {
          name: "systemProgram";
          address: "11111111111111111111111111111111";
        },
      ];
      args: [
        {
          name: "series";
          type: "u8";
        },
        {
          name: "id";
          type: "u64";
        },
      ];
    },
    {
      name: "updateApps";
      discriminator: [110, 205, 19, 176, 236, 16, 136, 203];
      accounts: [
        {
          name: "authority";
          writable: true;
          signer: true;
          relations: ["pickdAccount"];
        },
        {
          name: "pickdAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [112, 105, 99, 107, 100];
              },
            ];
          };
        },
      ];
      args: [
        {
          name: "add";
          type: {
            vec: {
              defined: {
                name: "app";
              };
            };
          };
        },
        {
          name: "remove";
          type: {
            vec: "pubkey";
          };
        },
        {
          name: "done";
          type: "bool";
        },
      ];
    },
    {
      name: "updatePicks";
      discriminator: [248, 5, 6, 218, 217, 76, 159, 176];
      accounts: [
        {
          name: "player";
          signer: true;
        },
        {
          name: "roundAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [114, 111, 117, 110, 100];
              },
              {
                kind: "arg";
                path: "series";
              },
              {
                kind: "arg";
                path: "id";
              },
            ];
          };
        },
        {
          name: "entryAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [101, 110, 116, 114, 121];
              },
              {
                kind: "account";
                path: "roundAccount";
              },
              {
                kind: "arg";
                path: "preset";
              },
              {
                kind: "account";
                path: "playerWallet";
              },
            ];
          };
        },
        {
          name: "playerWallet";
        },
        {
          name: "sessionToken";
          optional: true;
        },
      ];
      args: [
        {
          name: "series";
          type: "u8";
        },
        {
          name: "id";
          type: "u64";
        },
        {
          name: "preset";
          type: "u8";
        },
        {
          name: "picks";
          type: {
            array: ["u8", 3];
          };
        },
      ];
    },
    {
      name: "updatePrices";
      discriminator: [62, 161, 234, 136, 106, 26, 18, 160];
      accounts: [
        {
          name: "roundAccount";
          writable: true;
          pda: {
            seeds: [
              {
                kind: "const";
                value: [114, 111, 117, 110, 100];
              },
              {
                kind: "arg";
                path: "series";
              },
              {
                kind: "arg";
                path: "id";
              },
            ];
          };
        },
      ];
      args: [
        {
          name: "series";
          type: "u8";
        },
        {
          name: "id";
          type: "u64";
        },
      ];
    },
  ];
  accounts: [
    {
      name: "entryAccount";
      discriminator: [76, 12, 50, 124, 214, 250, 136, 116];
    },
    {
      name: "pickdAccount";
      discriminator: [126, 116, 195, 45, 72, 131, 224, 86];
    },
    {
      name: "playerStatsAccount";
      discriminator: [158, 195, 4, 140, 206, 224, 147, 71];
    },
    {
      name: "roundAccount";
      discriminator: [130, 93, 63, 79, 92, 58, 4, 134];
    },
    {
      name: "tableAccount";
      discriminator: [70, 48, 78, 32, 207, 102, 88, 176];
    },
  ];
  events: [
    {
      name: "authorityTransferAccepted";
      discriminator: [149, 165, 140, 221, 104, 203, 239, 121];
    },
    {
      name: "authorityTransferCancelled";
      discriminator: [31, 228, 187, 148, 20, 99, 237, 48];
    },
    {
      name: "authorityTransferProposed";
      discriminator: [103, 244, 27, 116, 177, 4, 100, 119];
    },
    {
      name: "boostRevealed";
      discriminator: [235, 77, 39, 81, 146, 170, 32, 40];
    },
    {
      name: "claimed";
      discriminator: [217, 192, 123, 72, 108, 150, 248, 33];
    },
    {
      name: "delegatedRoundAborted";
      discriminator: [24, 226, 143, 182, 193, 106, 194, 58];
    },
    {
      name: "keeperSet";
      discriminator: [116, 85, 200, 22, 76, 163, 56, 243];
    },
    {
      name: "picksUpdated";
      discriminator: [51, 208, 20, 10, 238, 54, 198, 132];
    },
    {
      name: "refunded";
      discriminator: [35, 103, 149, 246, 196, 123, 221, 99];
    },
    {
      name: "roundAborted";
      discriminator: [90, 160, 161, 65, 133, 85, 69, 76];
    },
    {
      name: "roundDelegated";
      discriminator: [240, 151, 244, 152, 24, 223, 29, 0];
    },
    {
      name: "roundEnded";
      discriminator: [70, 113, 6, 162, 176, 78, 201, 19];
    },
    {
      name: "roundLocked";
      discriminator: [19, 58, 91, 157, 24, 76, 207, 7];
    },
    {
      name: "roundOpened";
      discriminator: [99, 173, 228, 72, 142, 57, 109, 178];
    },
    {
      name: "roundStarted";
      discriminator: [180, 209, 2, 244, 238, 48, 170, 120];
    },
    {
      name: "tableJoined";
      discriminator: [29, 211, 20, 117, 168, 33, 234, 24];
    },
    {
      name: "tableSettled";
      discriminator: [6, 155, 231, 170, 21, 56, 119, 116];
    },
    {
      name: "ticksScheduled";
      discriminator: [113, 222, 234, 206, 175, 128, 163, 160];
    },
  ];
  errors: [
    {
      code: 6000;
      name: "invalidProgramData";
      msg: "Invalid Program Data";
    },
    {
      code: 6001;
      name: "unauthorized";
      msg: "Unauthorized signer";
    },
    {
      code: 6002;
      name: "appNotFound";
      msg: "App not found";
    },
    {
      code: 6003;
      name: "duplicateApp";
      msg: "App mint or feed already listed";
    },
    {
      code: 6004;
      name: "appListFull";
      msg: "App list exceeds MAX_APPS";
    },
    {
      code: 6005;
      name: "invalidAuthority";
      msg: "Invalid authority";
    },
    {
      code: 6006;
      name: "noPendingAuthority";
      msg: "No pending authority";
    },
    {
      code: 6007;
      name: "invalidKeeper";
      msg: "Invalid keeper pubkey";
    },
    {
      code: 6008;
      name: "sameKeeper";
      msg: "Same keeper pubkey";
    },
    {
      code: 6009;
      name: "overBudget";
      msg: "Picks exceed budget";
    },
    {
      code: 6010;
      name: "mathOverflow";
      msg: "Arithmetic overflow";
    },
    {
      code: 6011;
      name: "duplicatePick";
      msg: "Picks must be distinct";
    },
    {
      code: 6012;
      name: "invalidPick";
      msg: "Pick is not in the round's app list";
    },
    {
      code: 6013;
      name: "invalidSeries";
      msg: "Invalid series";
    },
    {
      code: 6014;
      name: "editingInProgress";
      msg: "App list is being edited";
    },
    {
      code: 6015;
      name: "notEnoughApps";
      msg: "At least 3 apps required";
    },
    {
      code: 6016;
      name: "invalidRoundId";
      msg: "Round id does not match next_round_id";
    },
    {
      code: 6017;
      name: "previousRoundNotLocked";
      msg: "Previous round not locked";
    },
    {
      code: 6018;
      name: "invalidPreset";
      msg: "Invalid fee preset";
    },
    {
      code: 6019;
      name: "roundNotOpen";
      msg: "Round is not open for joining";
    },
    {
      code: 6020;
      name: "lockTimeNotReached";
      msg: "Lock time not reached";
    },
    {
      code: 6021;
      name: "roundOutOfOrder";
      msg: "Round locked out of order";
    },
    {
      code: 6022;
      name: "alreadyDelegated";
      msg: "Round already delegated";
    },
    {
      code: 6023;
      name: "roundNotLocked";
      msg: "Round is not locked";
    },
    {
      code: 6024;
      name: "startDeadlinePassed";
      msg: "Start deadline passed";
    },
    {
      code: 6025;
      name: "invalidPrice";
      msg: "Invalid price";
    },
    {
      code: 6026;
      name: "invalidFeed";
      msg: "Invalid price feed";
    },
    {
      code: 6027;
      name: "feedCountMismatch";
      msg: "Feed accounts do not match the round's apps";
    },
    {
      code: 6028;
      name: "stalePrice";
      msg: "Price is stale";
    },
    {
      code: 6029;
      name: "roundNotLive";
      msg: "Round is not live";
    },
    {
      code: 6030;
      name: "roundEnded";
      msg: "Round has ended";
    },
    {
      code: 6031;
      name: "staleTable";
      msg: "Table index is not the open table";
    },
    {
      code: 6032;
      name: "tableFull";
      msg: "Table is full";
    },
    {
      code: 6033;
      name: "nameTooLong";
      msg: "Name too long";
    },
    {
      code: 6034;
      name: "roundNotEnded";
      msg: "End time not reached";
    },
    {
      code: 6035;
      name: "roundNotFinalized";
      msg: "Round has not ended";
    },
    {
      code: 6036;
      name: "roundNotDelegated";
      msg: "Round not delegated";
    },
    {
      code: 6037;
      name: "tableAlreadySettled";
      msg: "Table already settled";
    },
    {
      code: 6038;
      name: "tableNotSettleable";
      msg: "Table needs at least 2 players to settle";
    },
    {
      code: 6039;
      name: "entryCountMismatch";
      msg: "Entry accounts do not match the table's players";
    },
    {
      code: 6040;
      name: "entryMismatch";
      msg: "Entry does not belong to this table or seat";
    },
    {
      code: 6041;
      name: "tableNotSettled";
      msg: "Table not settled";
    },
    {
      code: 6042;
      name: "notAWinner";
      msg: "Entry did not win";
    },
    {
      code: 6043;
      name: "entryNotRefundable";
      msg: "Entry is not eligible for a refund";
    },
    {
      code: 6044;
      name: "alreadyClaimed";
      msg: "Already claimed or refunded";
    },
    {
      code: 6045;
      name: "startDeadlineNotReached";
      msg: "Start deadline not reached";
    },
  ];
  types: [
    {
      name: "app";
      type: {
        kind: "struct";
        fields: [
          {
            name: "mint";
            type: "pubkey";
          },
          {
            name: "feed";
            type: "pubkey";
          },
        ];
      };
    },
    {
      name: "appCount";
      type: {
        kind: "struct";
        fields: [
          {
            name: "mint";
            type: "pubkey";
          },
          {
            name: "count";
            type: "u32";
          },
        ];
      };
    },
    {
      name: "authorityTransferAccepted";
      type: {
        kind: "struct";
        fields: [
          {
            name: "oldAuthority";
            type: "pubkey";
          },
          {
            name: "newAuthority";
            type: "pubkey";
          },
        ];
      };
    },
    {
      name: "authorityTransferCancelled";
      type: {
        kind: "struct";
        fields: [
          {
            name: "authority";
            type: "pubkey";
          },
          {
            name: "pendingAuthority";
            type: "pubkey";
          },
        ];
      };
    },
    {
      name: "authorityTransferProposed";
      type: {
        kind: "struct";
        fields: [
          {
            name: "authority";
            type: "pubkey";
          },
          {
            name: "pendingAuthority";
            type: "pubkey";
          },
        ];
      };
    },
    {
      name: "boostRevealed";
      type: {
        kind: "struct";
        fields: [
          {
            name: "round";
            type: "pubkey";
          },
          {
            name: "appIndex";
            type: "u8";
          },
        ];
      };
    },
    {
      name: "claimed";
      type: {
        kind: "struct";
        fields: [
          {
            name: "player";
            type: "pubkey";
          },
          {
            name: "table";
            type: "pubkey";
          },
          {
            name: "amount";
            type: "u64";
          },
        ];
      };
    },
    {
      name: "delegatedRoundAborted";
      type: {
        kind: "struct";
        fields: [
          {
            name: "series";
            type: "u8";
          },
          {
            name: "id";
            type: "u64";
          },
        ];
      };
    },
    {
      name: "entryAccount";
      type: {
        kind: "struct";
        fields: [
          {
            name: "round";
            type: "pubkey";
          },
          {
            name: "table";
            type: "pubkey";
          },
          {
            name: "player";
            type: "pubkey";
          },
          {
            name: "preset";
            type: "u8";
          },
          {
            name: "picks";
            type: {
              array: ["u8", 3];
            };
          },
          {
            name: "claimed";
            type: "bool";
          },
          {
            name: "bump";
            type: "u8";
          },
        ];
      };
    },
    {
      name: "keeperSet";
      type: {
        kind: "struct";
        fields: [
          {
            name: "keeper";
            type: "pubkey";
          },
        ];
      };
    },
    {
      name: "pickdAccount";
      type: {
        kind: "struct";
        fields: [
          {
            name: "authority";
            type: "pubkey";
          },
          {
            name: "keeper";
            type: "pubkey";
          },
          {
            name: "usdcMint";
            type: "pubkey";
          },
          {
            name: "series";
            type: {
              array: [
                {
                  defined: {
                    name: "series";
                  };
                },
                3,
              ];
            };
          },
          {
            name: "apps";
            type: {
              vec: {
                defined: {
                  name: "app";
                };
              };
            };
          },
          {
            name: "editing";
            type: "bool";
          },
          {
            name: "pendingAuthority";
            type: {
              option: "pubkey";
            };
          },
          {
            name: "bump";
            type: "u8";
          },
        ];
      };
    },
    {
      name: "picksUpdated";
      type: {
        kind: "struct";
        fields: [
          {
            name: "round";
            type: "pubkey";
          },
          {
            name: "player";
            type: "pubkey";
          },
          {
            name: "preset";
            type: "u8";
          },
          {
            name: "picks";
            type: {
              array: ["u8", 3];
            };
          },
        ];
      };
    },
    {
      name: "playerStatsAccount";
      type: {
        kind: "struct";
        fields: [
          {
            name: "player";
            type: "pubkey";
          },
          {
            name: "league";
            type: "u8";
          },
          {
            name: "played";
            type: "u32";
          },
          {
            name: "wins";
            type: "u32";
          },
          {
            name: "totalWon";
            type: "u64";
          },
          {
            name: "feesPaid";
            type: "u64";
          },
          {
            name: "bump";
            type: "u8";
          },
        ];
      };
    },
    {
      name: "refunded";
      type: {
        kind: "struct";
        fields: [
          {
            name: "player";
            type: "pubkey";
          },
          {
            name: "table";
            type: "pubkey";
          },
          {
            name: "amount";
            type: "u64";
          },
        ];
      };
    },
    {
      name: "roundAborted";
      type: {
        kind: "struct";
        fields: [
          {
            name: "series";
            type: "u8";
          },
          {
            name: "id";
            type: "u64";
          },
        ];
      };
    },
    {
      name: "roundAccount";
      type: {
        kind: "struct";
        fields: [
          {
            name: "keeper";
            type: "pubkey";
          },
          {
            name: "series";
            type: "u8";
          },
          {
            name: "id";
            type: "u64";
          },
          {
            name: "lockTs";
            type: "i64";
          },
          {
            name: "endTs";
            type: "i64";
          },
          {
            name: "startedTs";
            type: "i64";
          },
          {
            name: "apps";
            type: {
              vec: {
                defined: {
                  name: "roundApp";
                };
              };
            };
          },
          {
            name: "boosted";
            type: {
              option: "u8";
            };
          },
          {
            name: "status";
            type: {
              defined: {
                name: "roundStatus";
              };
            };
          },
          {
            name: "openTable";
            type: {
              array: ["u32", 3];
            };
          },
          {
            name: "playableTables";
            type: "u32";
          },
          {
            name: "bump";
            type: "u8";
          },
        ];
      };
    },
    {
      name: "roundApp";
      type: {
        kind: "struct";
        fields: [
          {
            name: "mint";
            type: "pubkey";
          },
          {
            name: "feed";
            type: "pubkey";
          },
          {
            name: "cost";
            type: "u8";
          },
          {
            name: "picks";
            type: "u32";
          },
          {
            name: "startPrice";
            type: "i64";
          },
          {
            name: "lastPrice";
            type: "i64";
          },
          {
            name: "lastPriceTs";
            type: "i64";
          },
          {
            name: "endPrice";
            type: "i64";
          },
        ];
      };
    },
    {
      name: "roundDelegated";
      type: {
        kind: "struct";
        fields: [
          {
            name: "series";
            type: "u8";
          },
          {
            name: "id";
            type: "u64";
          },
        ];
      };
    },
    {
      name: "roundEnded";
      type: {
        kind: "struct";
        fields: [
          {
            name: "series";
            type: "u8";
          },
          {
            name: "id";
            type: "u64";
          },
          {
            name: "endedAt";
            type: "i64";
          },
        ];
      };
    },
    {
      name: "roundLocked";
      type: {
        kind: "struct";
        fields: [
          {
            name: "series";
            type: "u8";
          },
          {
            name: "id";
            type: "u64";
          },
          {
            name: "lockedAt";
            type: "i64";
          },
        ];
      };
    },
    {
      name: "roundOpened";
      type: {
        kind: "struct";
        fields: [
          {
            name: "series";
            type: "u8";
          },
          {
            name: "id";
            type: "u64";
          },
          {
            name: "lockTs";
            type: "i64";
          },
          {
            name: "endTs";
            type: "i64";
          },
        ];
      };
    },
    {
      name: "roundStarted";
      type: {
        kind: "struct";
        fields: [
          {
            name: "series";
            type: "u8";
          },
          {
            name: "id";
            type: "u64";
          },
          {
            name: "startedTs";
            type: "i64";
          },
        ];
      };
    },
    {
      name: "roundStatus";
      type: {
        kind: "enum";
        variants: [
          {
            name: "open";
          },
          {
            name: "locked";
          },
          {
            name: "live";
          },
          {
            name: "ended";
          },
          {
            name: "settled";
          },
          {
            name: "refundable";
          },
          {
            name: "delegated";
          },
          {
            name: "aborted";
          },
        ];
      };
    },
    {
      name: "series";
      type: {
        kind: "struct";
        fields: [
          {
            name: "nextRoundId";
            type: "u64";
          },
          {
            name: "lastLockedRoundId";
            type: "u64";
          },
          {
            name: "lastCounts";
            type: {
              vec: {
                defined: {
                  name: "appCount";
                };
              };
            };
          },
        ];
      };
    },
    {
      name: "sessionTokenV2";
      type: {
        kind: "struct";
        fields: [
          {
            name: "authority";
            type: "pubkey";
          },
          {
            name: "targetProgram";
            type: "pubkey";
          },
          {
            name: "sessionSigner";
            type: "pubkey";
          },
          {
            name: "feePayer";
            type: "pubkey";
          },
          {
            name: "validUntil";
            type: "i64";
          },
        ];
      };
    },
    {
      name: "tableAccount";
      type: {
        kind: "struct";
        fields: [
          {
            name: "round";
            type: "pubkey";
          },
          {
            name: "preset";
            type: "u8";
          },
          {
            name: "index";
            type: "u32";
          },
          {
            name: "players";
            type: {
              vec: "pubkey";
            };
          },
          {
            name: "names";
            type: {
              array: [
                {
                  array: ["u8", 32];
                },
                5,
              ];
            };
          },
          {
            name: "pot";
            type: "u64";
          },
          {
            name: "settled";
            type: "bool";
          },
          {
            name: "winners";
            type: "u8";
          },
          {
            name: "winnerCount";
            type: "u8";
          },
          {
            name: "scores";
            type: {
              array: ["i64", 5];
            };
          },
          {
            name: "bump";
            type: "u8";
          },
        ];
      };
    },
    {
      name: "tableJoined";
      type: {
        kind: "struct";
        fields: [
          {
            name: "round";
            type: "pubkey";
          },
          {
            name: "preset";
            type: "u8";
          },
          {
            name: "tableIndex";
            type: "u32";
          },
          {
            name: "player";
            type: "pubkey";
          },
        ];
      };
    },
    {
      name: "tableSettled";
      type: {
        kind: "struct";
        fields: [
          {
            name: "round";
            type: "pubkey";
          },
          {
            name: "preset";
            type: "u8";
          },
          {
            name: "tableIndex";
            type: "u32";
          },
          {
            name: "winners";
            type: "u8";
          },
          {
            name: "winnerCount";
            type: "u8";
          },
          {
            name: "topScore";
            type: "i64";
          },
        ];
      };
    },
    {
      name: "ticksScheduled";
      type: {
        kind: "struct";
        fields: [
          {
            name: "series";
            type: "u8";
          },
          {
            name: "id";
            type: "u64";
          },
          {
            name: "taskId";
            type: "i64";
          },
          {
            name: "iterations";
            type: "i64";
          },
        ];
      };
    },
  ];
  constants: [
    {
      name: "pickdSeed";
      type: "bytes";
      value: "[112, 105, 99, 107, 100]";
    },
  ];
};
