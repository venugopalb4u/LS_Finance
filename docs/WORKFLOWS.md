# Workflows

## Sign in and access

```
Admin creates user -> assigns role -> (optional) page changes for that user
User signs in -> temporary password? -> choose own password
              -> permissions loaded -> menu built -> Home
Every request -> signed in? -> page permission? -> data ownership? -> data or refusal
```

## Permission decision

```
Admin role?  yes -> every page
             no  -> highest level among the user's roles
                    -> setting made for this user replaces it
                    -> Admin pages are always None
```

## Personal expense

```
Add expense -> account and category -> bill photo (optional) -> save
            -> account balance and budget update
```

## Crop season

```
Farm -> field -> start season -> expenses (cash or credit) -> harvest
     -> sale -> invoice -> payment received -> close season
```

## Monthly rent

```
Active leases -> Generate dues -> held advance adjusted automatically
              -> add utility charges -> Record payment
                    full  -> Paid
                    part  -> Part paid, balance remains
                    extra -> kept as advance
                    none after due date -> Overdue -> Needs attention
```

## Invoice states

```
Issued -> Part paid -> Paid
   |          |
   +-> Overdue (past due date with a balance)
No cash payment -> Cancelled (rent month can then be billed again)
```

## Tenant move out

```
Move out -> 1. date
         -> 2. deposit used for unpaid rent, damages deducted, unused advance refunded
         -> 3. check and finish -> deposit refunded, lease Ended, flat Vacant
```

## Backup

```
backup_db.cmd -> dated file -> copy to second location -> remove files older than 30 days
restore_db.cmd -> restore newest file into a test database -> result on Backups page
```
